# Exports Safari Traveller data from the live database into data/raw/*.json (re-runnable).
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$raw = Join-Path $PSScriptRoot '..\data\raw'
New-Item -ItemType Directory -Force -Path $raw | Out-Null
function Q($sql, $name) { $a = @{sql = $sql } | ConvertTo-Json -Compress; .\stmcp.ps1 mysql_query $a (Join-Path $raw $name) }

Q "SELECT c.id,c.name,c.iso_code,c.region,c.tier,(SELECT COUNT(*) FROM properties p WHERE p.country_id=c.id) total,(SELECT COUNT(*) FROM properties p WHERE p.country_id=c.id AND p.status='published') published FROM countries c HAVING total>0 ORDER BY total DESC" 'countries.json'
Q "SELECT id,name,slug,country_id,park_type,description,latitude,longitude,property_count FROM reserves_parks ORDER BY country_id,name" 'reserves.json'

$cols = "p.id,p.name,p.slug,p.property_type,p.status,p.country_id,p.reserve_park_id,p.region,p.formatted_address,p.latitude,p.longitude,p.website,p.phone,p.international_phone,p.email,p.google_maps_url,p.google_rating,p.google_review_count,p.price_tier,p.room_count,p.star_rating,p.short_description,LEFT(p.description,1200) description,g.internal_grade,g.internal_score,g.external_grade,g.external_score,g.external_stars,(SELECT pc.meta_description FROM property_content pc WHERE pc.property_id=p.id AND pc.meta_description<>'' ORDER BY pc.word_count DESC LIMIT 1) meta_description,(SELECT pc.og_image FROM property_content pc WHERE pc.property_id=p.id AND pc.og_image<>'' LIMIT 1) og_image"
$from = "FROM properties p LEFT JOIN property_grades g ON g.property_id=p.id"
for ($i = 0; $i -lt 8; $i++) { $off = $i * 150; Q "SELECT $cols $from WHERE p.status='published' ORDER BY p.id LIMIT 150 OFFSET $off" "published_$i.json" }

# Candidates: strongest lodges and operators per country, any status except rejected, ranked by rating x review volume
Q "SELECT * FROM (SELECT $cols, ROUND(p.google_rating*LOG10(1+p.google_review_count),2) score, ROW_NUMBER() OVER (PARTITION BY p.country_id ORDER BY p.google_rating*LOG10(1+p.google_review_count) DESC) rn $from WHERE p.property_type IN ('lodge','tented_camp') AND p.google_review_count>=40 AND p.website<>'' AND (p.business_status IS NULL OR p.business_status IN ('','OPERATIONAL'))) x WHERE rn<=25" 'cand_lodges.json'
Q "SELECT $cols $from WHERE p.property_type IN ('tour_operator','guide') ORDER BY p.country_id, p.google_rating DESC" 'cand_operators.json'
Q "SELECT i.property_id,i.url,i.alt_text,i.image_type,i.sort_order,i.is_primary FROM property_images i JOIN properties p ON p.id=i.property_id WHERE p.status='published' AND i.sort_order<=3 AND i.url NOT LIKE '%blur_%' AND i.url NOT LIKE '%logo%' ORDER BY i.property_id,i.is_primary DESC,i.sort_order" 'images_published.json'
Get-ChildItem $raw | Select-Object Name, Length
