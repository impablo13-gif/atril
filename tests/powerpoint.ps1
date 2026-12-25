# Abre los PPTX de salidas/ en PowerPoint y saca una imagen por lamina. Cierra solo lo que abre.
$dir = (Resolve-Path "$PSScriptRoot\..\salidas").Path
$had = @(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count
$app = New-Object -ComObject PowerPoint.Application
foreach ($n in $args) {
  $p = $app.Presentations.Open("$dir\$n.pptx", -1, 0, 0)
  $c = 0; $wb = ''
  foreach ($s in $p.Slides) { foreach ($h in $s.Shapes) { if ($h.HasChart) { $c++ } } ; $s.Export("$dir\ppt-$n-$($s.SlideIndex).png", 'PNG', 640, 360) }
  "$n laminas=$($p.Slides.Count) graficos nativos=$c"
  $p.Close()
}
if ($had -eq 0) { $app.Quit() }
