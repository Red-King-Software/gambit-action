# Gambit para GitHub Actions

[English](README.md)

Ejecuta [Gambit](https://github.com/Red-King-Software/gambit) en GitHub Actions. Gambit mide con
Lighthouse qué apps y etiquetas de terceros ralentizan una tienda Shopify. Esta Action guarda sus
informes HTML y JSON, escribe un resumen en la ejecución y hace que la comprobación falle cuando las
apps pasan de los límites que pongas.

```yaml
- uses: Red-King-Software/gambit-action@v1
  with:
    url: tutienda.com
    fail-on: heavy
    budget: time=1s
    lang: es
```

## Qué obtienes

- **Un resumen en la página de la ejecución:** el veredicto de cada página y dispositivo, la parte
  del tiempo de procesador que se llevan las apps y etiquetas, la velocidad, lo que ha pasado de los
  límites y el resumen completo de Gambit.
- **Una anotación de error por cada límite superado**, que se ve en la ejecución y en la pull
  request.
- **Los informes HTML y JSON** en un artefacto de la ejecución, `gambit-report` salvo que le pongas
  otro nombre.
- **Salidas** para los pasos siguientes: el veredicto, si se han cumplido los límites y el código de
  salida de Gambit.

Sin `fail-on` ni `budget`, la ejecución solo informa. Con ellos, falla cuando algo se pasa.

## Entradas

| Entrada | Por defecto | Qué hace |
| --- | --- | --- |
| `url` | (obligatoria) | Dirección de la tienda o de una página. Para varias páginas de una tienda, una dirección por línea. |
| `pages` | `false` | `true` mide también una colección y un producto de la tienda. |
| `device` | `mobile` | `mobile` (móvil), `desktop` (escritorio) o `both` (los dos). |
| `fail-on` | | Falla si una app o etiqueta pesa esto o más: `a-bit-heavy` (algo pesada), `heavy` (pesada) o `very-heavy` (muy pesada). |
| `budget` | | Falla si todas las apps y etiquetas juntas pasan de estos límites: `time=1s`, `data=500kb`, `share=25%`, separados por comas o uno por línea. |
| `lang` | `en` | Idioma de los informes y del resumen, `en` o `es`. |
| `version` | `0.4.0` | Versión de Gambit en npm, como `0.4.0` o `latest`. La de por defecto es la que se ha probado con esta versión de la Action. |
| `upload-reports` | `true` | `false` no guarda los informes como artefacto. |
| `artifact-name` | `gambit-report` | Nombre del artefacto. Cámbialo si la Action se ejecuta más de una vez en un flujo. |

Qué significa cada peso y cada límite, y cómo mide Gambit, está en
[el README de Gambit](https://github.com/Red-King-Software/gambit/blob/main/README.es.md#límites-en-ci).

## Salidas

| Salida | Valor |
| --- | --- |
| `verdict` | El peor veredicto de las páginas medidas: `too-heavy`, `heavy` o `light`. |
| `passed` | Con `fail-on` o `budget`, `true` si nada se ha pasado y `false` si algo sí. Vacía sin límites. |
| `exit-code` | El código de salida de Gambit: `0` terminado, `1` la medición falló, `2` entradas no válidas, `3` por encima de los límites. |
| `report-dir` | Carpeta con los informes HTML y JSON. |

## Ejemplos

- [Cada noche](examples/nightly.yml): mide la tienda y falla si una app o etiqueta pasa a ser muy
  pesada o si las apps y etiquetas se llevan la mitad del tiempo de procesador.
- [Después de cada despliegue del tema](examples/after-deploy.yml): mide la portada y un producto
  en cuanto se publica el tema.

## Conviene saber

- **Tiempo:** cada página tarda alrededor de un minuto por dispositivo. `pages: true` mide tres
  páginas.
- **Ruido:** dos cargas de la misma página difieren, hasta alrededor de una quinta parte del tiempo
  de procesador en 9 de cada 10 tiendas que medimos. Deja algo de margen sobre lo que mides hoy, o
  una comprobación puede fallar solo por el ruido.
- **Máquinas:** probada en `ubuntu-latest` y `windows-latest`. Usa el Chrome que traen las máquinas
  de GitHub. Gambit necesita Node 22.19 o posterior: la Action usa el Node de la máquina si es lo
  bastante nuevo y, si no, instala Node 24 para el resto del trabajo.
- **Quién ve los resultados:** en un repositorio público, cualquiera puede abrir el resumen y los
  informes de una ejecución. Usa un repositorio privado si los resultados de tu tienda no deben ser
  públicos.
- **Fijar la versión:** `@v1` sigue la última versión 1.x. Para quedarte en una versión exacta, usa
  una etiqueta como `@v1.0.0` o su commit.

## Licencia y marcas

MIT, consulta [LICENSE](LICENSE). Hecho por [Red King Software](https://github.com/Red-King-Software).

Shopify es una marca registrada de Shopify Inc. Gambit es un proyecto independiente de código
abierto y no está afiliado, respaldado ni patrocinado por Shopify Inc. Lighthouse es un proyecto de
Google. Los nombres de apps y proveedores pertenecen a sus dueños y solo se muestran para
identificar el código que sirven.
