param(
  [Parameter(Mandatory = $true)]
  [string]$ProjectId,

  [string]$Region = "us-central1",
  [string]$ServiceName = "traceback",
  [string]$GeminiApiKey = $env:GEMINI_API_KEY
)

$ErrorActionPreference = "Stop"

Write-Host "Deploying TraceBack to Google Cloud Run ($ProjectId / $Region)..." -ForegroundColor Cyan

$envArgs = "NODE_ENV=production,GEMINI_MODEL=gemini-2.5-flash,FIRESTORE_PROJECT_ID=$ProjectId"
if (-not [string]::IsNullOrWhiteSpace($GeminiApiKey)) {
  $envArgs = "$envArgs,GEMINI_API_KEY=$GeminiApiKey"
}

gcloud config set project $ProjectId
gcloud run deploy $ServiceName `
  --source . `
  --region $Region `
  --platform managed `
  --allow-unauthenticated `
  --port 8080 `
  --memory 512Mi `
  --set-env-vars $envArgs

Write-Host "Deployment command completed." -ForegroundColor Green
