# Setup Git + push para GitHub (conta tomazmsc)
# Corre este script UMA vez dentro da pasta do projecto.
# Como abrir: clica com o botão direito na pasta -> "Open in Terminal" -> cola e corre.

Set-Location $PSScriptRoot

# 1. Limpar .git corrompido (criado pelo ambiente de build)
if (Test-Path ".git") {
    Write-Host "A remover .git anterior..." -ForegroundColor Yellow
    Remove-Item -Recurse -Force ".git"
}

# 2. Inicializar repositório com branch 'main'
git init -b main

# 3. Configurar identidade para esta repo (conta tomazmsc)
git config user.name  "tomazmsc"
git config user.email "tomazmsc@users.noreply.github.com"

# Confirmar conta activa
Write-Host ""
Write-Host "Conta configurada:" -ForegroundColor Cyan
git config user.name
git config user.email

# 4. Adicionar todos os ficheiros e fazer commit inicial
git add .
git commit -m "feat: initial commit — Voluntarios Cascais Rugby PWA"

# 5. Ligar ao repositório remoto e fazer push
git remote add origin https://github.com/tomazmsc/voluntarios-cascais.git
git push -u origin main

Write-Host ""
Write-Host "Feito! Verifica em: https://github.com/tomazmsc/voluntarios-cascais" -ForegroundColor Green
