param([string]$Tool, [string]$ArgsJson = '{}', [string]$Out = '')
# Calls the Safari Traveller server bridge. Key is read from the environment or a local untracked file.
$keyFile = Join-Path $PSScriptRoot '.stkey'
$key = if ($env:ST_MCP_KEY) { $env:ST_MCP_KEY } else { (Get-Content $keyFile -Raw).Trim() }
$body = '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"' + $Tool + '","arguments":' + $ArgsJson + '}}'
$r = Invoke-WebRequest -Uri ("https://safari-traveller.com/mcp/?key=" + $key) -Method POST -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json' -UseBasicParsing -TimeoutSec 120
$j = $r.Content | ConvertFrom-Json
$text = if ($j.result.content) { ($j.result.content | ForEach-Object { $_.text }) -join "`n" } else { $r.Content }
if ($Out) { [System.IO.File]::WriteAllText($Out, $text, (New-Object System.Text.UTF8Encoding $false)); "saved $Out ($($text.Length) chars)" } else { $text }
