# Fontes do mapa da apuração

- Resultados e localidades de votação no Exterior: Tribunal Superior Eleitoral, catálogo EA11 e arquivos EA20 de 2026. O backend consulta os arquivos oficiais durante a apuração.
- Relação entre localidades de votação e países, com coordenadas: GeoNames `cities1000` e `countryInfo`, usada para posicionar e agrupar as localidades. Os nomes exibidos dos países são localizados pelo navegador.
- Limites de países: Natural Earth, camada Admin 0 Countries em escala 1:110m. Essa camada é generalizada e alguns territórios pequenos aparecem junto ao país administrador.

O agrupamento por país soma os resultados oficiais das localidades de votação mapeadas para cada país. Países sem localidades apuradas aparecem sem percentual.
