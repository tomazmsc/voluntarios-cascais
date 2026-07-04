# Gera os ícones da PWA a partir do logótipo original do clube.
# Uso:  powershell -File scripts\gerar-icones.ps1 -Origem "C:\caminho\para\logo.png"
param(
  [Parameter(Mandatory = $true)][string]$Origem
)

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $Origem)) { throw "Ficheiro não encontrado: $Origem" }

$pasta = Join-Path $PSScriptRoot '..\public\icons'
$pasta = (Resolve-Path $pasta).Path
$original = [System.Drawing.Image]::FromFile($Origem)
$corFundo = [System.Drawing.ColorTranslator]::FromHtml('#164F16')

# recorte quadrado central do original
$lado = [Math]::Min($original.Width, $original.Height)
$recorte = New-Object System.Drawing.Rectangle(
  [int](($original.Width - $lado) / 2),
  [int](($original.Height - $lado) / 2),
  $lado, $lado)

function Gerar([int]$tamanho, [double]$escala, [string]$nome) {
  $bmp = New-Object System.Drawing.Bitmap($tamanho, $tamanho)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear($corFundo)
  $ladoDestino = [int]($tamanho * $escala)
  $margem = [int](($tamanho - $ladoDestino) / 2)
  $destino = New-Object System.Drawing.Rectangle($margem, $margem, $ladoDestino, $ladoDestino)
  $g.DrawImage($original, $destino, $recorte, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $bmp.Save((Join-Path $pasta $nome), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "✓ $nome"
}

Gerar 192 1.0  'icon-192.png'
Gerar 512 1.0  'icon-512.png'
Gerar 512 0.72 'maskable-512.png'   # margem de segurança para ícones maskable

$original.Dispose()
Write-Output "Ícones atualizados em $pasta"
