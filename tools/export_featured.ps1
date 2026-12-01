# Pulls full records + images for the featured shortlist (IDs live in data/featured-ids.txt, one list, comma separated).
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$ids = (Get-Content ..\data\featured-ids.txt -Raw).Trim()
$cols = "p.id,p.name,p.slug,p.property_type,p.status,p.country_id,p.reserve_park_id,p.region,p.formatted_address,p.latitude,p.longitude,p.website,p.phone,p.international_phone,p.google_maps_url,p.google_rating,p.google_review_count,p.price_tier,p.room_count,p.star_rating,p.short_description,LEFT(p.description,1200) description,g.internal_grade,g.internal_score,g.external_grade,g.external_score,g.external_stars,(SELECT pc.meta_description FROM property_content pc WHERE pc.property_id=p.id AND pc.meta_description<>'' ORDER BY pc.word_count DESC LIMIT 1) meta_description,(SELECT pc.og_image FROM property_content pc WHERE pc.property_id=p.id AND pc.og_image<>'' LIMIT 1) og_image,(SELECT rp.name FROM reserves_parks rp WHERE rp.id=p.reserve_park_id) reserve_name"
$a = @{sql = "SELECT $cols FROM properties p LEFT JOIN property_grades g ON g.property_id=p.id WHERE p.id IN ($ids)" } | ConvertTo-Json -Compress
.\stmcp.ps1 mysql_query $a C:\Dev\safari-traveller\data\featured-records.json
$b = @{sql = "SELECT property_id,url,alt_text,image_type,sort_order,is_primary FROM property_images WHERE property_id IN ($ids) AND url NOT LIKE '%blur_%' AND url NOT LIKE '%logo%' AND url NOT LIKE '%.svg%' AND url NOT LIKE '%icon%' ORDER BY property_id,is_primary DESC,sort_order LIMIT 600" } | ConvertTo-Json -Compress
.\stmcp.ps1 mysql_query $b C:\Dev\safari-traveller\data\featured-images.json
