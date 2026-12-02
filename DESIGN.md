# Diseño y arquitectura

La interfaz usa Inter, números tabulares, etiquetas de 11 px con tracking .1em y cifras de 28–44 px. El tema claro usa fondo #FFFFFF, tinta #0A0A0A, gris #737373, línea #E5E5E5 y superficie #F6F6F6. El tema oscuro usa #0A0A0A, #FAFAFA, #8A8A8A, #262626 y #141414 respectivamente.

Las secciones se delimitan con líneas de 1 px. Los controles tienen bordes rectos y las acciones principales invierten tinta y fondo. Los presupuestos normales usan barras sólidas, las alertas usan rayado y contorno, y los excesos usan etiquetas invertidas. La grilla apila sus secciones y KPIs en móvil.

- src/app compone el panel y la sesión.
- src/lib contiene cálculos, fechas y formato.
- src/hooks gestiona suscripciones y sus estados.
- src/services contiene Firebase, las escrituras autenticadas y la demostración.
- src/components/ui y src/components/layout contienen piezas compartidas.
- src/features separa summary, budgets, trends, transactions y accounts.
