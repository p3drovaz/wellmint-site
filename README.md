# Site do Wellmint

Arquivos do site https://wellmint.com.br. Gerados no repositório do app por `scripts/build-site.mjs`; não edite aqui à mão.

## Pasta `app-videos/`: não apagar

É de lá que o app baixa os vídeos dos exercícios (`https://wellmint.com.br/app-videos/<id>.<versão>.mp4`). Ela não faz parte do site gerado: quem põe os arquivos é `node scripts/videos-publicar.mjs` (repositório do app). As versões antigas ficam, porque quem ainda não atualizou o app continua pedindo por elas. Ao publicar o site, copie os arquivos novos por cima sem apagar esta pasta. A conferência `.github/workflows/app-videos.yml` barra o PR que apagar algum vídeo.
