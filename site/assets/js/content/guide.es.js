// The Documentation's guide to the site, in Spanish (guide.fr.js is the reference: the same structure, the same chapters).
// build(X) receives the page's helpers and returns « El sitio » (the documentation's home) and the guides of Arena, Coach and
// Orga and Carto. A page is named as the Spanish menu names it, with a link.
import APP from "../chrono/doc/app.es.js";

export function build(X) {
  const { html, raw, subTabs, fr = true, admin = false, owner = false, track = false } = X;
  // a page of the site, as the menus name it
  const P = (href, label) => html`<a href="${href}">${label}</a>`;
  // a module's documentation
  const M = (mod, label) => html`<a href="#/documentation?module=${mod}">${label}</a>`;
  // a tab of the module's documentation shown (Orga: « El trazado »)
  const D = (tab, label, goto) => html`<a href="#/documentation?onglet=${tab}${goto ? `&voir=${goto}` : ""}" data-tab-link="${tab}"${raw(goto ? ` data-goto="${goto}"` : "")}>${label}</a>`;
  const chapters = (list, CH) => raw(subTabs(list, list[0][0]).s.replace(/<div data-subpanel="([a-z-]+)"( hidden)?><\/div>/g, (m0, k, hid) =>
    `<div data-subpanel="${k}"${hid || ""}>${CH[k]().s}</div>`));
  const slide = (kicker, title, body, id) => html`<section class="mx-slide"${raw(id ? ` id="${id}"` : "")}><p class="mx-kicker">${kicker}</p><h2>${title}</h2>${body}</section>`;
  const list = (items) => html`<ul class="mx-list">${items.filter(Boolean).map((i) => html`<li><span>${i}</span></li>`)}</ul>`;
  // a chapter of Orga's documentation
  const CHAP = (chapter, label) => html`<a href="#/documentation?module=orga&voir=${chapter}" data-tab-link="orga" data-goto="${chapter}">${label}</a>`;
  // the desktop application's own documentation (site/assets/js/chrono/doc/app.*.js, Chronoz's own, which the application shows too): a slide a section
  const appDoc = (kicker) => html`<p class="muted" style="margin:0 0 14px">${APP.lede}</p>${APP.sections.map((sec) => slide(kicker, sec.title,
    raw(sec.html.replace(/<table>/g, '<div class="table-wrap"><table class="data compact">').replace(/<\/table>/g, "</table></div>")), `chrono-app-${sec.id}`))}`;

  // what each documentation says under its title
  const LEDE = {
    home: html`Ozimut en pocas palabras y, después, la documentación de cada módulo: elige el que te interese.`,
    arena: html`Las competiciones: el calendario, los resultados de los organizadores, el directo y el análisis de los tiempos parciales.`,
    coach: owner ? html`Entrenar: los análisis de tracks GPS, las descripciones de control, los símbolos del mapa, los juegos y la VAM.`
      : html`Entrenar: los análisis de tracks GPS, los juegos y la VAM.`,
    orga: html`Los eventos del organizador, una carrera o un entrenamiento cada uno: el trazado de recorridos, las salidas, el directo, los resultados, el análisis y el equipo.`,
    carto: html`Dibujar y actualizar mapas de orientación en el navegador: archivos OCAD y Mapper, datos abiertos y LiDAR, trabajo de campo con el móvil, impresión, trabajo en equipo.`,
  };

  // ======================================================================================================
  // El sitio: the documentation's home, short
  // ======================================================================================================
  function site() {
    return html`
      ${slide("El sitio", "Los módulos y la cuenta", html`
        <p>Ozimut tiene varios módulos, Arena, Stats, Coach, Orga y Carto: la página de módulos, a la que llegas al entrar, te propone elegir uno,
          y la barra superior muestra entonces solo sus páginas. El logotipo de Ozimut te devuelve a ella en cualquier momento. Orga y Carto, los módulos de
          los organizadores y los cartógrafos, solo aparecen a quienes los usan: márcalos al registrarte, en Ajustes › Módulos o al pie de la página
          de módulos, o deja que lleguen solos: aparecen en cuanto te unes al equipo de un evento, de un trazado o de un mapa, o empiezas uno. Arena,
          Stats y Coach se ocultan en Ajustes › Módulos. Un módulo oculto sigue abriéndose desde un enlace; Orga se usa en ordenador, Carto también
          en el móvil.</p>
        ${list([
          html`<b>Sin cuenta</b>, Ozimut muestra lo que es público: Arena, Coach salvo la comparación con los demás corredores, y en Stats el corredor, la clasificación y las
            carreras del periodo que la federación publica libremente.`,
          html`<b>Una cuenta</b> se abre con una dirección de correo electrónico y una contraseña, y después los países donde corres (${P("#/reglages?onglet=pays", "Ajustes › Mis países")}).
            Para Francia, el nombre y el número de licencia se comprueban con la lista de federados: es lo que abre ${fr ? "las clasificaciones y tu página de corredor" : "las clasificaciones francesas"}.
            La cuenta solo guarda lo necesario; ${P("#/compte/confidentialite", "Normas del sitio y privacidad")} explica qué, dónde y durante cuánto tiempo.`,
          html`Bajo tu nombre: la página de módulos, esta documentación, los ${P("#/reglages", "Ajustes")}, «Contacto» y cerrar sesión. Las páginas
            todavía en pruebas llevan la mención «beta», las que aún están en construcción «alfa».`,
        ])}`, "menus")}
      ${slide("El sitio", "Mi club", html`
        <p>${P("#/monclub", "Mi club")}, bajo tu nombre, reúne tu club: en Francia eres miembro de él por tu licencia; en otros países, pides unirte.
          Ahí ves a sus miembros y sus funciones (responsable, organizador, cartógrafo, tesorero), sus eventos, sus mapas y sus cuentas. Un miembro
          de la junta pasa a ser responsable pidiéndolo («Gestionar mi club») y luego asigna las funciones.</p>
        <p id="roles"><b>Las funciones y lo que abren</b></p>
        ${list([
          html`<b>Miembro</b>: ve a los demás miembros y sus funciones, los eventos del club, la lista de sus mapas (en miniatura) y su propia cuenta.`,
          html`<b>Responsable</b>: configura el club, da y retira funciones, invita, acepta o quita miembros, elige los clubes con los que compensar; tiene además todo lo del organizador, el cartógrafo y el tesorero — no lo del entrenador.`,
          html`<b>Organizador</b>: crea los eventos del club, los vincula enseguida al calendario y forma parte de sus equipos (si el club lo configura así); ve los mapas del club y los usa para un evento, sin poder descargarlos.`,
          html`<b>Cartógrafo</b>: lleva la mapoteca: añade mapas y sus nuevas versiones, los descarga, decide quién puede usarlos y su embargo; edita sin invitación los mapas de Carto abiertos a los cartógrafos del club.`,
          html`<b>Tesorero</b>: sigue los importes debidos y los pagos, lee el extracto bancario, lleva la cuenta de cada miembro y envía los extractos de fin de año; configura también quién paga las inscripciones, la cuenta bancaria y la compensación.`,
          html`<b>Entrenador</b>: ve, en los análisis de mapa, los tracks GPS que los miembros del club solo muestran a sus entrenadores.`,
          html`<b>Invitado</b>: mediante un enlace del responsable: miembro hasta el día indicado, con las funciones que da el enlace.`,
        ])}
        ${list([
          html`<b>Lo que paga el club</b>: cada club elige quién paga las inscripciones de sus miembros —cada uno las suyas, el club las de los
            campeonatos, todas, o las que marca el tesorero—. El formulario de inscripción se lo dice al corredor.`,
          html`<b>Las cuentas</b>: cada miembro ve lo que el club ha pagado por él y lo que queda por devolver. El tesorero ve lo que otros clubes deben
            por sus corredores en las carreras del club, lo que el club debe a los organizadores, la cuenta de cada miembro y su resumen de fin de
            año (un PDF, enviado por correo en nombre del club), la compensación con los clubes que la han aceptado y un diario para descargar. El
            extracto bancario se lee en el navegador, sin enviarse: las transferencias con referencia se marcan como pagadas.`,
          html`Ningún pago pasa por Ozimut: las transferencias se hacen entre las personas y los clubes; Ozimut solo dice quién debe qué a quién.`,
        ])}`, "club")}
      ${slide("El sitio", "País, idioma y tema", html`
        ${list([
          html`<b>El país</b>, arriba, elige las competiciones que ves: el calendario de una treintena de países, leído cada mañana en su federación,
            sus resultados y su directo, abiertos a todos. Las clasificaciones solo existen donde Ozimut tiene los resultados de la federación: Francia
            (${fr ? "el CN oficial y " : ""}el índice Ozimut) y España (el índice Ozimut).`,
          html`<b>El idioma</b> —español, alemán, francés o inglés— cambia en este dispositivo y, con la sesión iniciada, para la cuenta (los correos lo siguen).`,
          html`<b>El tema</b>, bajo la luna: Día, Claro, Bosque, Sotobosque o Noche; por defecto, claro en un ordenador y oscuro en un móvil.`,
        ])}`, "pays")}
      ${slide("El sitio", "Las alertas", html`
        <p>En los ${P("#/reglages", "Ajustes")}, cada alerta llega por correo electrónico, por notificación o por ambos: <b>una de mis carreras está en línea</b>${fr ? "" : " (con una licencia francesa)"},
          <b>mi hora de salida está publicada</b>, <b>una nueva carrera en mis regiones</b> y <b>se acerca el cierre de inscripciones</b>. Las
          notificaciones se configuran dispositivo por dispositivo; los correos de alerta se habilitan cuenta por cuenta, ya que el número de envíos del sitio es limitado.</p>`, "compte")}
      ${slide("El sitio", "En el móvil", html`
        ${list([
          html`<b>La aplicación</b>: «Instalar la aplicación» en el menú bajo tu nombre (Chrome, Edge, Android); en iPhone, Compartir › «Añadir a pantalla de
            inicio», que es también la única forma de recibir allí las notificaciones.`,
          html`<b>Compartir un track</b> desde el reloj o el móvil con Ozimut abre el ${P("#/analyse-solo", "Análisis individual")} con el archivo; no se
            envía nada.`,
        ])}`, "telephone")}`;
  }

  // ======================================================================================================
  // Arena
  // ======================================================================================================
  const ARENA = [["competitions", "Las competiciones"], ["resultats", "Resultados"], ["direct", "En directo"], ["analyse", "Análisis"]];
  function arena() {
    return chapters(ARENA, {
      competitions: () => html`
        ${slide("Arena", "Una página, todas las competiciones", html`
          <p>Arena es una sola página, las ${P("#/agenda", "Competiciones")} del país elegido: tres casillas eligen las de hoy, las próximas y las de los
            últimos 60 días. El calendario llega cada mañana del de la federación: las carreras, y también los entrenamientos, concentraciones y
            cursos. Se puede filtrar por fecha, disciplina, región${fr ? ", departamento y por las carreras que cuentan para el CN" : ""}; en un ordenador, un mapa
            muestra dónde se celebran.${fr ? " Los campeonatos y nacionales de las próximas temporadas también vienen del calendario nacional, a menudo provisional, antes de que su organizador los inscriba en la agenda: aparecen como «provisional», y su fecha y su organización aún pueden cambiar." : ""}</p>
          ${list([
            html`<b>Una competición próxima</b> se abre junto a la lista: el lugar y cómo llegar, el anuncio, ${fr ? "el número de inscritos por recorrido, " : ""}el
              cierre de inscripciones y botones cuando existen: la lista de salida${fr ? " (con el CN de cada uno y el puesto que permite esperar)" : ""},
              «Seguir en directo», el seguimiento GPS.`,
            html`<b>Inscribirse</b>: cuando sus organizadores han abierto las inscripciones en Ozimut, la competición ofrece «Inscribirse». Con tu
              cuenta te inscribes a ti, a «Mis corredores» (familia, amigos, federados o no) y a tus hijos; sin cuenta, el formulario la crea a la
              vez. El importe aparece antes de confirmar —o «a cargo de tu club» cuando tu club paga esta carrera—, y luego la referencia que indicar
              en la transferencia y la cuenta del organizador. ${P("#/mes-inscriptions", "Mis inscripciones")} las reúne; la lista de inscritos es
              pública, sin importes ni números de licencia.`,
            html`<b>Una competición pasada</b> abre su página: los resultados en la primera pestaña y, cuando se publican los tiempos parciales, cada vista
              de su análisis. «‹ Competiciones» te devuelve a la lista donde la dejaste.`,
          ])}`)}`,
      resultats: () => html`
        ${slide("Arena", "Los resultados de los organizadores", html`
          <p>Los resultados de los últimos 60 días aparecen tal como los publican los organizadores, a menudo esa misma tarde, días antes que la federación.
            Ozimut los busca por sí mismo varias veces al día, y cada 20 minutos los sábados y domingos por la tarde:</p>
          ${list([
            html`en las <b>plataformas</b> de resultados: liveresultat, WinSplits, Helga, O'Live, SPORTident Center, OResults, OrientLive, los sitios MeOSDjango (entre ellos Orientation Data);`,
            html`en la <b>web del club</b> organizador: sus páginas y sus archivos (HTML de OE o de MeOS, IOF XML, PDF);`,
            html`en las <b>subidas</b> de los organizadores y sus <b>emisiones en directo</b> (consulta la documentación de ${M("orga", "Orga")}).`,
          ])}
          <p>Una carrera en curso lo indica («en curso») mientras haya corredores en el terreno. Cuando existen varios documentos, Ozimut muestra el mejor:
            el del organizador antes que los de las plataformas, y los resultados en directo en último lugar (no se corrigen después). Los corredores se
            reconocen por su nombre y su club.</p>`)}
        ${!fr ? "" : html`
        <section class="mx-slide">
          <p class="mx-kicker">Resultados</p>
          <h2>Puntuaciones y CN provisionales</h2>
          <p>El sitio calcula puntuaciones provisionales con las reglas de cada método, para los corredores reconocidos.</p>
          ${list([
            html`<b>Oficial</b>: el CN oficial de cada corredor reconocido, 15 días antes de la carrera, y la regla de la FFCO (media ordinaria sobre los dos
              tercios más rápidos).`,
            html`<b>Ozimut</b>: el nivel habitual de cada corredor reconocido, 15 días antes de la carrera, el valor Ozimut del recorrido (la
              media de nivel × tiempo de los más rápidos: el 90 % del pelotón en bosque, dos tercios en sprint) y el factor de reescalado del día. El índice Ozimut
              provisional tras la carrera sigue la regla de las plazas.`,
            html`Solo se puntúan las listas <b>por recorrido</b>. Una lista por categoría se puntúa recorrido por recorrido una vez que se sabe qué categorías
              corrían en qué recorrido (según las listas por recorrido de la misma carrera, la lista de inscripción de la FFCO o el anuncio de la prueba). Los
              corredores no reconocidos se quedan sin CN.`,
            html`Estos valores son provisionales hasta que la FFCO los publique: los valores definitivos pueden diferir si se corrigen resultados
              o se añaden corredores.`,
          ])}
        </section>`}`,
      direct: () => html`
        ${slide("Arena", "En directo", html`
          <p>El día de la carrera, «Seguir en directo» retransmite los resultados publicados durante la carrera en liveresultat, O'Live, SPORTident Center, OResults, OrientLive, un
            sitio MeOSDjango, o enviados por el organizador desde su programa de cronometraje. Una competición en la que un control o la meta ha registrado
            una picada en la última media hora se marca «en directo».</p>
          ${list([
            html`<b>Por recorrido o por categoría</b>: puesto, tiempo, diferencia, hora de salida${fr ? ", el CN de cada uno y el puesto que permite esperar, y la puntuación de su tiempo" : ""}.
              Un corredor que sigue en el terreno tiene una hora de llegada estimada a partir de sus controles de radio y del tiempo de los que ya han llegado.`,
            html`<b>Seguir</b>: «Mi club» (los corredores de tu club, todas las categorías), «Aún en carrera», «Todos los pasos» de los últimos 15
              minutos, y los de tu club, que pueden hacer vibrar y sonar el móvil en cada paso.`,
            html`<b>Las picadas recientes</b> aparecen en verde (menos de 3 minutos) y luego en amarillo (menos de 9); una búsqueda encuentra un corredor o un club.`,
            html`En cuanto llega un tiempo parcial, «Análisis» analiza la carrera en directo.`,
          ])}`)}`,
      analyse: () => html`
        ${slide("Arena", "Análisis", html`
          <p>Cuando se publican los tiempos parciales, la página de una carrera los analiza recorrido por recorrido, en varias vistas: Tabla, Diferencias,
            Pasos, Tramos, Perfil, Cara a cara, Grupos, Autonomía, Regularidad y Balance.</p>`)}
        <section class="mx-slide">
          <p class="mx-kicker">Tiempos parciales</p>
          <h2>El tiempo perdido y los errores</h2>
          ${list([
            html`En cada tramo entre dos controles, el <b>tiempo perdido</b> es la diferencia entre el tiempo del corredor y el que su ritmo habitual
              en esta carrera permitía prever. Es negativo cuando el corredor va más rápido de lo habitual. El tiempo de referencia de un tramo es la
              media de los tiempos más rápidos (el sexto más rápido, sin el ganador), y el ritmo habitual, el tiempo del corredor en los tramos corridos
              sin error en relación con sus tiempos de referencia: un tramo largo cuenta más que uno corto, como en MeOS.`,
            html`Un <b>error</b> es un tramo en el que el corredor ha perdido al menos el 20 % del tiempo del tramo <b>y</b> al menos 10 segundos; ambos
              umbrales se pueden ajustar. Las columnas «Perdido» y «Sin tiempo perdido» solo cuentan los errores.`,
            html`Las <b>diferencias</b> se miden respecto al «superman», un corredor imaginario que tendría el mejor tiempo en cada tramo, entre todos los
              corredores o entre los que se comparan.`,
            html`Los <b>grupos</b> detectan a los corredores que pasan por los mismos controles con pocos segundos de diferencia, control tras control.`,
          ])}
        </section>
        <section class="mx-slide">
          <p class="mx-kicker">Tiempos parciales</p>
          <h2>Pasos, autonomía, regularidad, control de tiempos</h2>
          ${list([
            html`El <b>gráfico de pasos</b> sitúa a cada corredor a la hora en que pica cada control (su hora de salida más su tiempo acumulado):
              las líneas que se juntan son corredores que van juntos; una línea más inclinada es un corredor que alcanza a otros.`,
            html`<b>Autonomía</b>, quién siguió a quién: en cada tramo, dos corredores del recorrido que salieron del mismo control con menos de 20 segundos de
              diferencia se comparan a lo largo de todo el tramo, suponiendo que cada uno avanza a velocidad constante entre los dos controles. A menos de
              7 segundos el uno del otro, corren juntos; de 7 a 20 segundos, cada vez menos. El que pasa en segundo lugar sigue al otro. El índice de
              seguidor es el tiempo corrido detrás menos el tiempo corrido delante, en relación con el tiempo de carrera: positivo para un seguidor,
              negativo para una liebre. Seguir hace ganar tiempo (el otro lee el mapa y abre camino), de ahí el interés de detectarlo; ambos umbrales se
              pueden ajustar.`,
            html`<b>Regularidad</b>: en cada tramo, el índice de rendimiento es el tiempo de referencia (la media del mejor cuarto de los tiempos)
              dividido entre el tiempo del corredor: 100 % si va tan rápido como los mejores. La irregularidad es la desviación típica de estos índices, cada
              tramo ponderado por su tiempo de referencia, en relación con el índice medio del corredor: un corredor regular mantiene el mismo ritmo de un
              tramo a otro, un corredor irregular alterna buenos tramos y dudas. La dispersión de un tramo, dejando aparte el nivel de cada uno, muestra
              aquellos en los que todo el mundo ha variado: los tramos trampa. Solo cuentan los corredores que llegaron con todos sus tiempos.`,
            html`El <b>control de tiempos</b> revisa los propios tiempos parciales. Un tramo con tiempo negativo en el mismo control para al menos dos
              corredores delata una base mal sincronizada (la de ese control o la del anterior): desplaza a todos los que pican en ella. Un tramo negativo
              aislado delata una pinza sin borrar, que conserva las picadas de una carrera anterior. Un corredor clasificado sin un control que los demás
              han picado probablemente lo picó antes de su salida, y el programa descartó esa picada. El organizador lo ve al subir sus resultados, antes
              de publicarlos; el lector, encima de los análisis, y las casillas afectadas aparecen enmarcadas en la tabla.`,
          ])}
        </section>`,
    });
  }

  // ======================================================================================================
  // Coach
  // ======================================================================================================
  const COACH = [["carte", "Análisis"], ["solo", "Análisis individual"], ["multi", "Comparar con los demás corredores"], ["cartes", "Mis mapas"], ["entrainements", "Entrenamientos"], ...(owner ? [["definitions", "Descripciones de control"], ["symboles", "Símbolos del mapa"]] : []),     // (the accounts named Le Helloco only, auth.owner)
    ["jeux", "Juegos"], ["vma", "VAM"], ["routes", "Rutas calculadas"], ...(track ? [["suivi", "Seguimiento GPS"]] : [])];     // (every account's since 2026-11-04)
  function coach() {
    return chapters(COACH, {
      carte: () => html`
        ${slide("Coach", "Análisis", html`
          <p>El ${P("#/analyses", "Análisis")} se abre con la lista de las competiciones y entrenamientos cuyo organizador ha publicado el mapa y los recorridos.</p>
          ${list([
            html`<b>La lista</b> se filtra por periodo, por país (encima de la lista), por tipo (competiciones o entrenamientos), por club organizador y por nombre;
              en un ordenador, el mapa del país está al lado, y el mapa del evento aparece en miniatura bajo el ratón.`,
            html`<b>Un evento elegido</b> ofrece dos acciones: <b>Ver el análisis</b> (los tracks compartidos, reproducidos juntos; el mapa se abre a pantalla completa en tu recorrido, encuadrado
              en el recorrido y los tracks, con los paneles plegados) y <b>Añadir mi track</b>, eligiendo quién lo verá («Visible para»): <b>Todos</b> (tu track se une a los de los demás, con tu consentimiento), <b>Yo y los entrenadores de mi club</b> (lo ves
              entre los de los demás, y solo los entrenadores que tu club ha designado en «Mi club» lo ven también: ni el organizador ni los demás corredores)
              o <b>Solo yo</b> (nadie más lo ve, y tú lo ves entre los tracks de los demás). El Análisis individual es para tus propios mapas. La ventana de
              envío vuelve a preguntarlo, y «Mi track es visible para» permite cambiarlo después. Añadir un track requiere una cuenta, y el organizador puede
              cerrar cualquiera de las entradas.`,
            html`<b>Añadir mi propio evento</b> abre el Análisis individual con tu mapa y tu track, para un entrenamiento o cualquier salida. Si el track es de una
              carrera con resultados publicados, o de un evento cuyo organizador ha publicado el mapa, la página lo propone.`,
          ])}`)}`,
      solo: () => html`
        ${slide("Coach", "Análisis individual", html`
          <p>El ${P("#/analyse-solo", "Análisis individual")} reproduce tu carrera sobre tu mapa con tu track GPS. Se entra desde el ${P("#/analyses", "Análisis")}:
            «Añadir mi propio evento» (un entrenamiento, cualquier salida, o una competición cuyo mapa tienes: la página propone sus tiempos parciales
            publicados cuando el track es de ella), o el mapa que publicó el organizador, sin mapa que aportar ni calibración que hacer.</p>
          <p><b>Compartir</b> un análisis con una persona (un entrenador, un amigo): el botón «Compartir» de un análisis guardado, «Compartir mi track con una persona» en el análisis de un evento, «Invitar a una persona» para sus organizadores. Escribes para quién es, Ozimut crea un enlace solo para esa persona, de un solo uso durante 7 días; lo abre con su cuenta y encuentra el análisis entre los suyos, marcado «compartido contigo». La quitas cuando quieras.</p>
          ${list([
            html`<b>Los archivos</b>: el mapa (imagen, PDF, KMZ, o el propio archivo OCAD o Mapper), el track (GPX, FIT o TCX) y, si los tienes, la
              calibración del mapa (KMZ, archivo de georreferenciación) y los recorridos en IOF XML. En un móvil, «Fotografiar el mapa».`,
            html`<b>La calibración</b> se hace sola: el recorrido se lee en el mapa y el track se coloca encima; si la lectura se equivoca, unos clics la corrigen.`,
            html`<b>La carrera</b> se reproduce después, a pantalla completa si quieres, tramo a tramo, con el tiempo perdido, el ritmo y las gráficas del
              reloj (frecuencia cardiaca, cadencia, altitud…).`,
            html`<b>El track</b> se colorea por ritmo, frecuencia cardiaca, altitud, pendiente, cadencia o potencia (lo que registró el reloj), con su
              leyenda; puedes recortar el principio y el final (el calentamiento, la vuelta) y <b>exportar una imagen</b> del mapa con el track, un título
              y la leyenda, guardada en tu dispositivo.`,
            html`<b>¿Sin track GPS?</b> « Dibujar mi ruta »: haz clic en tu ruta sobre el mapa, control tras control; los parciales publicados (o los que
              escribas, al menos el de meta) la hacen correr como el track de un reloj; « Ajustar a los caminos » coloca luego cada tramo sobre el paso más cercano que lee el mapa.
              Una ruta dibujada no sirve para compararse con los demás corredores. <b>📏</b> mide una distancia en el mapa, y « Orientación del mapa »
              puede girar el tramo en curso hacia arriba.`,
          ])}
          <p>El mapa y el track se leen en tu navegador y no salen de él; solo se guarda la calibración de los controles, para recuperar el análisis tal como
            lo dejaste.</p>`)}`,
      multi: () => html`
        ${slide("Coach", "Comparar con los demás corredores", html`
          <p>«${P("#/analyses", "Comparar con los demás corredores")}» muestra lado a lado los tracks de todos los que corrieron una competición o un entrenamiento,
            sobre el mapa que preparó el organizador (consulta la documentación de ${M("orga", "Orga")}). Elige la carrera, añade tu track —solo guarda las
            posiciones y las horas— y compara. Necesitas una cuenta.</p>
          ${list([
            html`<b>La reproducción</b>, como en Livelox: hora real, salida en masa, espera en los controles, un tramo cada vez.`,
            html`<b>A la izquierda del mapa</b>, la pestaña «Tramos» (abierta desde el principio) detalla los tramos de un corredor, y la pestaña «Análisis» los tiempos parciales (los publicados en una competición), las diferencias, las variantes de ruta y, en un
              entrenamiento, los ejercicios del organizador (pasillo, rumbo).`,
            html`<b>El acceso</b>: todas las cuentas, los miembros de un club (y sus invitados, con el código que les da el organizador) o una contraseña. Tu propio archivo muestra además tus gráficas junto al mapa,
              solo para ti.`,
            html`Cada uno puede <b>comentar</b> su carrera (« Mi comentario »), que leen todos los que ven
              los tracks. El organizador puede abrir el análisis <b>a los visitantes sin cuenta</b>: solo ven los tracks de los corredores que lo aceptaron.
              Un recorrido <b>score</b> (controles en cualquier orden) muestra el orden de cada uno.`,
          ])}`)}`,
      entrainements: () => html`
        ${slide("Coach", "Los entrenamientos del club", html`
          <p>${P("#/entrainements", "Entrenamientos")} sustituye la encuesta que los clubes hacen circular antes de cada entrenamiento.</p>
          ${list([
            html`<b>Los entrenamientos a los que puedes apuntarte</b>: los de tu club, aquellos cuyo enlace te han enviado y los abiertos a todos. Cada uno con su fecha, hora, punto de encuentro (coordenadas GPS, enlace de ruta), hasta cuándo apuntarse y la lista de quienes vienen, con su club.`,
            html`<b>Apuntarse</b>: «Añadir mi nombre». También puedes inscribir a otra persona (un niño, un amigo) y quitar en cualquier momento los nombres que hayas añadido.`,
            html`<b>El enlace del club</b>, enviado por sus organizadores y siempre el mismo, muestra los entrenamientos del club a quienes lo reciben, sin cuenta; con el código del entrenamiento ven a los inscritos, añaden su nombre y su club y abren los análisis (los miembros conectados no necesitan ni uno ni otro). La página lista los entrenamientos a la izquierda, el próximo primero, y después los de los dos últimos meses con su análisis cuando está en línea; lo que otros cambian aparece allí por sí solo.`,
            html`<b>Los organizadores</b> crean el entrenamiento en Orga (un evento «entrenamiento de club») y abren las inscripciones en su pestaña «Inscripciones»: la hora, el lugar, quién ve el entrenamiento (el club y el enlace, solo el club, solo el enlace o todo el mundo), el enlace para enviar y la lista, donde añaden o quitan a cualquiera.`,
            html`La fecha límite de inscripción se escribe con palabras («antes del martes por la noche»): Ozimut no cierra las inscripciones.`,
          ])}`)}`,
      cartes: () => html`
        ${slide("Coach", "Mis mapas", html`
          <p>${P("#/mes-cartes", "Mis mapas")} guarda tus mapas y los recorridos que hiciste en ellos, como un DOMA propio: una tabla de todos tus mapas
            (fecha, lugar, departamento, región, país, trazas), que se ordena por cualquier columna y se filtra con la lista de cada columna. Una celda elegida
            muestra al lado los mapas con el mismo valor (el nombre de un mapa: solo ese mapa), y el mapa del mundo los sitúa; un punto del mapa elige su fila.
            Cada mapa se abre con sus carreras dibujadas encima, de un color cada una o según el ritmo. Necesitas una cuenta.</p>
          ${list([
            html`<b>Añadir una carrera</b>: el Análisis individual guarda allí cada análisis cuando «Guardar el análisis» está marcado (por defecto); en el
              análisis de mapa de un organizador que lo permite, tu carrera va allí por sí sola (la pestaña «Exportar» lo detiene en un dispositivo). Un
              análisis guardado de nuevo sustituye al anterior. Se guarda el mapa tal como lo diste
              y el recorrido tal como está dibujado (posiciones en el mapa y horas, controles), nunca el archivo GPS. El mismo mapa se guarda una sola vez: otra
              carrera en él se le añade.`,
            html`<b>Importar</b>: los JPEG que exporta QuickRoute (los que guarda DOMA), los archivos de Ozimut, uno a uno o en un zip, o soltados en la página.
              La importación directa desde un DOMA aún no está abierta: su botón envía al equipo de Ozimut una solicitud lista para activarla.`,
            html`<b>Exportar</b>: cada mapa se convierte en un JPEG que cualquiera puede abrir (el mapa con tus recorridos), que contiene también el mapa original
              y las carreras; Ozimut lo vuelve a leer tal cual. Varios mapas marcados se exportan juntos en un zip, se comparten con un mismo enlace o se eliminan de una vez.`,
            html`<b>Datos personales</b>: la frecuencia cardiaca, la altitud y la cadencia solo se guardan si marcas la casilla (sin marcar por defecto).`,
            html`<b>Compartir</b>: tus mapas son privados. Un enlace a todos tus mapas, o a uno, los muestra a quien lo reciba, incluso sin cuenta, sin los datos
              personales; eliminar el enlace pone fin al uso compartido. Toda la biblioteca se comparte también con las personas que invites: un enlace de
              invitación, válido una vez y durante 7 días, le abre una pestaña con tu nombre en su «Mis mapas».`,
          ])}`)}`,
      definitions: () => html`
        ${slide("Coach", "Descripciones de control", html`
          <p>Las ${P("#/definitions", "Descripciones de control")} presentan los símbolos de la IOF columna por columna, cada uno con su equivalente en el mapa,
            sus nombres en 23 idiomas y una búsqueda. «Leer una línea de descripciones» detalla un ejemplo columna por columna. Para repasar, puedes ocultar
            los nombres, adivinar la descripción a partir del mapa, o el mapa a partir del símbolo.</p>`)}`,
      symboles: () => html`
        ${slide("Coach", "Símbolos del mapa", html`
          <p>Los ${P("#/symboles", "Símbolos del mapa")} son la leyenda completa de un mapa de bosque (ISOM 2017-2), color por color: cada símbolo con
            su número, su nombre y lo que significa, y señalados los que está prohibido cruzar. «Lo que dicen los colores» explica cuánto se puede correr
            según el verde. Para repasar, puedes ocultar los nombres o los dibujos.</p>
          <p>Estas dos páginas son dos pestañas de ${P("#/apprendre", "Aprender")}, con una tercera, «Entrenamiento»: una foto del terreno y cuatro círculos de
            control en el mapa, ¿cuál está sobre el elemento? Veinte preguntas de diez segundos por defecto; su número, su tiempo y lo que muestra la
            pregunta (foto, nombre, descripción) se ajustan; los cuatro extractos de cada pregunta se agrupan como en el cuestionario.</p>`)}`,
      jeux: () => html`
        ${slide("Coach", "Trece juegos de lectura de mapa", html`
          <p>Los ${P("#/jeux", "Juegos")} se juegan sobre mapas que el sitio dibuja en cada partida —un bosque con su relieve y su vegetación, una
            ciudad, un laberinto— y «fotos» del terreno dibujadas del mismo modo. No se envía nada; si estás conectado, tus partidas entran en la «Clasificación» de cada juego (tus 20 mejores, las 20 mejores de todos).</p>
          ${list([
            html`<b>Elección de ruta</b>: Ruta rápida (dibujar la más corta), Elección de recorrido (20 segundos de mapa, 5 para elegir), Variante más
              rápida, Elección de ruta entre tres o cuatro trazados.`,
            html`<b>Lectura del relieve y del terreno</b>: Curvas de nivel, ¿Subida o bajada?, Mapas idénticos, Encuentra el error, Trail'O.`,
            html`<b>Memoria</b>: Memoria de mapa, Memoria fotográfica y el Laberinto, visto en primera persona.`,
            html`<b>Descripciones</b>: ¿Qué control?, el entrenamiento de «Aprender» en dos niveles —Principiante, los grupos del cuestionario; Avanzado, extractos sorteados— (una foto del terreno, el círculo de control correcto en el mapa).`,
          ])}`)}`,
      vma: () => html`
        ${slide("Coach", "La VAM", html`
          <p>La página ${P("#/vma", "VAM")} presenta los tests (en laboratorio, VAMEVAL, Léger-Boucher, medio Cooper, Cooper, Course Navette, 45-15), calcula la
            velocidad aeróbica máxima a partir de un medio Cooper (6 minutos) o de un Cooper (12 minutos) —la calle de la pista cuenta, igual que la última
            vuelta incompleta—, deduce de ella los ritmos de entrenamiento y propone aplicaciones gratuitas para hacer los tests.</p>`)}`,
      routes: () => html`
        ${slide("Coach · prueba", "Las rutas calculadas", html`
          <p>En los dos análisis GPS, Ozimut propone, para cada tramo, las rutas más rápidas sobre el mapa,
            con su longitud, su desnivel y un tiempo estimado, y mide con el mismo modelo la ruta que tomó cada corredor.
            En el ${P("#/analyse-solo", "Análisis individual")} se calculan todos los tramos y la pestaña «Rutas», a la izquierda del mapa, los recoge tramo a tramo (los ajustes están en la pestaña «Cálculo de ruta», a la derecha); en
            «${P("#/analyse-club", "Comparar con los demás corredores")}», el tramo mostrado, con la lista de corredores. Es un prototipo: las rutas siguen
            el mapa tal como Ozimut lo lee, y esa lectura puede equivocarse. El cálculo arranca solo; se detiene en la pestaña «Cálculo de ruta», y el organizador
            de un análisis puede cerrarlo para su evento.</p>`)}
        ${slide("Coach · prueba", "1. Leer el mapa por sus colores", html`
          <p>El mapa es una imagen: Ozimut solo conoce sus colores. Cada punto se clasifica: el blanco (bosque por el que se corre bien), el amarillo
            (terreno abierto, más o menos claro), los tres verdes según su intensidad, el oliva (zona prohibida) y las «tintas» impresas encima: el
            negro, el gris, el marrón, el azul y el violeta del recorrido.</p>
          ${list([
            html`<b>Primero el papel</b>: en una foto es gris, más cálido o más frío, más oscuro en una esquina. Ozimut encuentra su color (los puntos
              claros y casi grises), lo mide por cuadrados de unos cincuenta metros y lo devuelve al blanco en todas partes; un mapa exportado, ya
              blanco, se queda como está. Una sombra más clara que el gris de la roca desnuda no es roca.`,
            html`<b>Las líneas de norte</b> —largas, rectas, paralelas y espaciadas con regularidad— se retiran (en cian en «Ver el terreno tal como se ha
              leído»): si no, formaban franjas de agua o de pantano a través del mapa.`,
            html`Una tinta es una <b>línea</b> o una <b>superficie</b> según su grosor, medido en metros: lo que queda cuando se borran las líneas de
              menos de 7 a 10 m de ancho (4 a 5 m en sprint) es una superficie. El negro grueso es un edificio o un gran cortado (infranqueable), el gris
              oscuro un edificio en sprint o roca desnuda en bosque, el marrón grueso una zona pavimentada, el azul grueso agua.`,
            html`<b>Los caminos</b>: las líneas negras finas (o gris oscuro, como en un escaneo) forman una red. Ozimut sigue cada línea, sus dos extremos y
              su dirección, y une por los extremos los trazos de un camino discontinuo cuando se miran por encima de su hueco. Una cadena de al menos
              30 m es un camino, de uno de tres tipos según sus trazos comparados con los demás caminos del mapa: carretera o pista (trazo continuo y más
              grueso, o trazos largos y gruesos), sendero, senda pequeña (trazos cortos). Los puntos, los triángulos y un trazo corto aislado no lo son.`,
            html`<b>La sobreimpresión de la organización</b>: el violeta impreso sobre amarillo, naranja o verde sale rojo en el papel. Sus zonas rayadas
              están prohibidas; sus bandas de cruces a lo largo de una carretera son rutas prohibidas: se cruzan, no se siguen; cerca de los controles del
              recorrido (sus círculos y números) se ignora. Los muros y vallas infranqueables, en cambio, no se distinguen de un camino en una foto: sus
              pequeños trazos son demasiado finos.`,
            html`Las <b>líneas azules finas</b> son los arroyos y, muy juntas, los pantanos. Las curvas de nivel, el recorrido, el texto y los puntos se
              borran: cada punto toma el color del terreno más cercano debajo.`,
            html`Después, el mapa se divide en celdas de unos 1,5 m, cada una con el terreno más presente. «Ver el terreno tal como se ha leído» muestra
              esas celdas sobre el mapa, con su leyenda: es lo primero que hay que comprobar. Ozimut avisa cuando la lectura parece errónea (mucha roca
              desnuda o edificios en bosque, un solo terreno casi en todas partes, ningún camino).`,
          ])}
          <p>Límites conocidos: la zona prohibida rayada en violeta se borra con el recorrido; los cortados infranqueables finos, los muros y las vallas
            son líneas negras como los caminos (el ajuste «Líneas negras finas» indica qué son).</p>`)}
        ${slide("Coach · prueba", "1 bis. Mejor: el mapa OCAD o Mapper", html`
          <p>El archivo del propio mapa —OCAD (.ocd) u OpenOrienteering Mapper (.omap, .xmap)— describe el terreno sin adivinar: Ozimut lo lee
            en tu navegador con el motor del trazado de recorridos y dibuja cada símbolo en su lugar exacto.</p>
          ${list([
            html`Las <b>superficies</b> según su color de relleno (o de rayado: azul para un pantano, oliva o violeta para una zona prohibida), capa por
              capa como en el mapa: un verde sobre un amarillo prevalece. El color mejor que el número, salvo cuando el número dice más: vegetación, andar, buena
              visibilidad (409), pantano infranqueable (307; 309 en ISOM 2000), vegetación infranqueable (411 en ISSprOM).`,
            html`Las <b>líneas</b> según su número, en la norma del mapa, reconocida por sus símbolos (ISOM 2017 e ISSprOM, ISOM 2000 e ISSOM 2007):
              carreteras y pistas (501 a 504), senderos (505), sendas pequeñas y cortafuegos (506 a 508) son los tres tipos de camino, continuos
              incluso cuando el mapa los dibuja discontinuos; los cortados, muros y vallas infranqueables (201, 515, 518; 201, 521 y 524 en ISOM
              2000) detienen la carrera, salvo en un punto de paso (519; 525 en ISOM 2000); los muros y vallas franqueables y los límites de
              vegetación son pasamanos; las líneas azules, arroyos.`,
            html`Las <b>líneas que cruzar</b>: taludes, muros de tierra y cárcavas (104 a 108), cortados franqueables (202), muros y vallas franqueables
              (513, 514, 516, 517 — en ISOM 2000: 106 a 110, 203, 519, 520, 522, 523) cuestan cada una un tiempo de cruce, 10 s por defecto para un
              corredor a 6:00 min/km (en proporción al ritmo), calibrado con los tiempos de los corredores cuando sus itinerarios cruzan al menos 5
              en 3 tramos; donde un camino las atraviesa, nada. Así, los itinerarios las rodean cuando el rodeo cuesta menos.`,
            html`El <b>terreno lento</b>: las superficies de zona de bloques densa (209), terreno pedregoso (210 carrera lenta, 211 andar, 212
              progresión difícil) y terreno arenoso (213) frenan la carrera además de la vegetación (70, 40 y 15 % del bosque limpio por defecto);
              una zona de bloques (208) no frena, como dice la ISOM. Un terreno pedregoso dibujado con puntos sueltos, muy por debajo de la
              densidad de la norma, no cuenta. Los análisis de mapa publicados antes del 10 de noviembre de 2026 solo tienen estas líneas y este
              terreno una vez publicados de nuevo.`,
            html`Las curvas de nivel, los símbolos puntuales, los textos y el recorrido se dejan de lado.`,
          ])}
          <p>En el Análisis individual, un archivo OCAD o Mapper soltado solo <b>es</b> el mapa: se dibuja aquí y el track se calibra por su
            georreferenciación. Soltado con una imagen del mapa —o elegido en el recuadro «Rutas calculadas», en los dos análisis—, sirve para
            las rutas, colocado sobre la imagen por su georreferenciación: debe tenerla y cubrir el mapa mostrado.</p>
          <p>Un análisis publicado desde el trazado de recorridos, o cuyos recorridos vienen de un proyecto OCAD (pestaña «Análisis» de un evento, en Orga), conserva lo que el mapa OCAD del organizador dice del terreno: sus itinerarios leen sus símbolos sin ningún archivo que
            soltar, y las zonas prohibidas y los límites que no se deben cruzar que el trazador dibujó en el recorrido forman parte de ello.
            Solo ese dibujo del terreno se envía con el recorrido, nunca el archivo OCAD.</p>`)}
        ${slide("Coach · prueba", "2. El tiempo de un paso", html`
          <p>El tiempo para ir de una celda a su vecina es la distancia, multiplicada por la lentitud del terreno y por la de la pendiente:</p>
          ${list([
            html`<b>El terreno</b>: su velocidad como porcentaje de la del bosque blanco: carretera o pista 130 %, sendero 125 %, senda pequeña 110 %, terreno abierto 110 %, semiabierto
              100 %, los tres verdes 75, 45 y 20 %, pantano 65 %, zona pavimentada 120 %. El agua, los edificios, la zona prohibida (y el gris
              en sprint) son infranqueables. Todo se ajusta en «Velocidad por terreno».`,
            html`<b>La pendiente</b>, leída en las curvas de nivel del mapa —levantadas sobre el terreno por su cartógrafo—, cada una a su altitud según el relieve del IGN (RGE ALTI, en Francia) o de los «Terrain Tiles» en otros lugares, que también rellena el espacio entre ellas («Relieve: solo el modelo» prescinde de ellas; una curva mal leída produce un escalón): en subida, cada metro
              ascendido cuesta tanto como 8 m en llano (el ajuste «1 m de subida equivale, en llano, a»); en bajada suave se va algo más rápido (hasta un 9 % más
              con un 15 % de pendiente), y más empinado se frena (al 30 %, un 29 % más lento que en llano).`,
            html`Los pasos van en 16 direcciones (las ocho vecinas y los saltos de caballo), lo que sigue una línea recta con un margen del 3 %.`,
          ])}
          <p>Ese tiempo corresponde a un ritmo de referencia en bosque blanco llano: 6:00 min/km por defecto, o el que escribas, o —si no escribes nada—
            el del corredor: en el Análisis individual, la mediana, sobre sus tramos, de su tiempo real dividido entre el tiempo del modelo en su propia
            ruta; en «Comparar con los demás corredores», la mediana de los corredores en el tramo.</p>`)}
        ${slide("Coach · prueba", "3. La prudencia de navegación", html`
          <p>Lo más corto no siempre es lo más seguro: lejos de cualquier referencia, en medio del bosque, se lee el mapa más a menudo, se va más despacio
            y uno se equivoca. Ozimut llama <b>pasamanos</b> a los caminos, los arroyos, los lindes entre terrenos distintos y los bordes de lo que
            detiene (agua, edificios). La prudencia añade al coste de un paso una parte de su tiempo que crece con la distancia al pasamanos más
            cercano, plena a 50 m:</p>
          <p class="mx-eq">coste = tiempo × (1 + prudencia × visibilidad × min(1, distancia / 50 m))</p>
          <p>La visibilidad pesa 1 en bosque blanco, de 1,2 a 1,4 en los verdes, 0,3 en terreno abierto y 0 en un camino. Al 20 % (el ajuste por
            defecto), cruzar un bosque sin referencias cuesta hasta una quinta parte más; al 0 %, se corre en línea recta como un corredor que nunca se
            equivoca. La prudencia elige la ruta; los tiempos mostrados siguen siendo los de la carrera sola, sin ella.</p>`)}
        ${slide("Coach · prueba", "4. Las variantes y el mapa de decisiones", html`
          <p>Ozimut hace crecer dos árboles de caminos más cortos en una elipse alrededor del tramo (lo bastante ancha para rodear un lago o ir a buscar
            una pista algo apartada): uno desde la salida y otro desde el control. Su suma en un punto es el coste de la mejor ruta que pasa por ese
            punto; la más baja da A, la más rápida, exacta en la cuadrícula. Las elecciones se leen en esa suma:</p>
          ${list([
            html`las <b>mesetas</b>: los tramos en los que los dos árboles coinciden; un camino seguido durante mucho tiempo es una;`,
            html`los <b>valles</b>: a lo largo de líneas que cruzan el tramo, en cada décima parte, cada hueco de la suma separado de los demás por una
              cresta (al menos un 1,5 % del tiempo de A) es un paso propio: ¿por dónde cortan el tramo las buenas rutas?`,
          ])}
          <p>Una propuesta se conserva si no cuesta más que A más el margen elegido (25 % por defecto), se aparta de las rutas conservadas en al menos
            una quinta parte de su trazado, y o bien corta el tramo por un valle que ninguna de ellas toma (ningún segmento del 30 % de su longitud
            puede acortarse más de un 1 %), o bien se aparta de ellas en un 30 % y sigue siendo <b>localmente óptima</b> en la mitad de su longitud. Un
            arco a través de un bosque uniforme no es una elección; el recto junto a una pista, un rodeo por un camino o alrededor de un verde sí lo
            son. Por último, cada ruta se tensa en líneas rectas, fuera de las 16 direcciones de la cuadrícula, y se mide como el track de un corredor.</p>
          <p>El <b>mapa de decisiones</b> colorea cada punto según el tiempo perdido al pasar por él: verde oscuro en una de las mejores rutas, luego
            verde claro, amarillo y naranja hasta el margen de las variantes; más allá, nada. Muestra de un vistazo los pasillos de las buenas
            elecciones y lo que cuesta salirse de ellos.</p>
          <p>Cada variante indica si pasa por la izquierda, por la derecha o recto respecto a la línea entre los controles.</p>`)}
        ${slide("Coach · prueba", "5. Tu ruta", html`
          <p>Un track GPS pasa a unos metros del camino que sigue (el error del GPS y el de la calibración): medido tal cual, iría por el bosque y
            costaría más que el camino. Por eso Ozimut lo coloca sobre el mapa: el camino más rápido del modelo que se mantiene dentro de su margen de
            error (de 12 a 25 m, según la calibración), sobre el camino cuando el track lo sigue. Luego mide la parte de esa ruta que sigue cada ruta
            calculada. Si sigue una en al menos el 80 % de su longitud, esa es la <b>ruta tomada</b> y cuenta su tiempo; si no, la lista muestra la parte
            de cada una («A 60 % · B 35 %») y cuenta el tiempo del track colocado.</p>
          ${list([
            html`<b>Elección</b>: el tiempo de la ruta tomada menos el de la ruta A: nulo cuando tomaste A;`,
            html`<b>Ejecución</b>: tu tiempo real menos el tiempo de la ruta tomada: lo que ha costado la propia carrera (dudas, errores, terreno
              más lento de lo que dice el mapa).`,
          ])}
          <p>Con el ritmo automático, la ejecución es nula en la mediana: indica qué tramos fueron más lentos o más rápidos de lo habitual.</p>`)}
        ${slide("Coach · prueba", "6. La calibración con los tramos corridos", html`
          <p>Las velocidades por defecto son las de un corredor medio. Los tramos cuya ruta se conoce dicen lo que valen para este corredor: se sabe
            cuántos metros corrió por un camino, fuera de él, en subida, y en cuánto tiempo. Ozimut saca de ellos tres números (la casilla «Calibrar
            las velocidades con los tramos corridos», marcada por defecto):</p>
          ${list([
            html`su <b>ritmo</b> en bosque limpio y llano;`,
            html`su <b>velocidad en los caminos</b> frente al bosque: solo si al menos dos tramos se corren sobre todo por caminos y dos sobre todo
              fuera de ellos;`,
            html`el <b>coste de la subida</b>: solo si la subida pesa un 4 % del tiempo en al menos seis tramos.`,
          ])}
          <p>Con pocos tramos, estos valores se mueven poco: solo se apartan de los valores por defecto si los tramos lo dicen claramente. Los tramos
            a más de un 25 % del modelo (un error, una parada, un mapa mal leído) se dejan de lado antes de un segundo ajuste: la calibración no debe
            absorber los errores que la ejecución quiere mostrar. Después, las rutas se recalculan con esas velocidades: A es la mejor ruta <i>para
            este corredor</i>, la elección se mide frente a ella y la ejecución frente a sus velocidades habituales. En «Comparar con los demás corredores», la
            velocidad en los caminos y la subida se calibran con todo el grupo (todos los tramos de todos los corredores), y cada uno conserva su
            ritmo.</p>`)}`,
      suivi: () => html`
        <div class="mx-callout"><b>En pruebas.</b> El seguimiento GPS solo se muestra por ahora a los
          administradores de Ozimut y a algunos probadores. Las aplicaciones para Android, Wear OS, iPhone y Apple Watch aún no se han probado nunca en un dispositivo real.</div>
        ${slide("Coach", "1. Para qué sirve el seguimiento GPS", html`
          <p>El ${P("#/suivi", "seguimiento GPS")} sirve para dos cosas: <b>registrar tu carrera</b> sin reloj GPS, con el teléfono, y
            <b>seguir en directo</b> a un corredor — sobre todo a un niño en el bosque, al que sus padres quieren ver avanzar y encontrar si se
            pierde. La misma traza, una posición por segundo, sirve después para los análisis.</p>
          ${list([
            html`<b>Seguir</b>: las cuentas que puedes seguir — tú, tus hijos, quienes te lo han permitido — y su carrera en curso.`,
            html`<b>Mis trazas</b>: tus carreras registradas y las de tus hijos, para verlas, descargarlas o abrirlas en el análisis individual.`,
            html`<b>Familia y dispositivos</b>: las cuentas de tus hijos, los dispositivos vinculados, quién puede seguir, los ajustes.`,
          ])}`)}
        ${slide("Coach", "2. Con qué se registra", html`
          <p>Una página web no puede registrar una posición con la pantalla bloqueada. Por eso se registra con:</p>
          ${list([
            html`<b>la aplicación Folloz</b> en Android o iPhone: el seguimiento en directo, sin cuenta, cada carrera guardada en GPX; vinculada con Ozimut, también envía sus carreras a la cuenta. Se inicia, se guarda el teléfono en un
              bolsillo o un brazalete y se detiene manteniendo pulsado el botón dos segundos. Un botón « Necesito ayuda » avisa enseguida a los
              seguidores;`,
            html`<b>un reloj Wear OS con 4G</b> (Samsung Galaxy Watch LTE, Google Pixel Watch LTE…) con la aplicación Folloz: registra y envía
              solo, sin teléfono, si tiene una línea móvil;`,
            html`<b>un Apple Watch</b> con la aplicación Folloz: registra solo y envía solo si tiene datos móviles;`,
            html`los demás relojes (Garmin, Polar, Suunto, Coros…) no dan a las aplicaciones acceso a la red móvil: solo pueden enviar su posición
              a través de un teléfono, que entonces puede registrar solo. Su traza se añade después de la carrera;`,
            html`<b>Traccar Client</b>, una aplicación gratuita, para probar sin Folloz.`,
          ])}
          <p>Folloz también funciona sola, sin cuenta de Ozimut: el teléfono seguido muestra un código que los teléfonos que lo siguen escanean en Folloz; su posición, cifrada solo para ellos, pasa por Ozimut sin poder leerse allí. Una cuenta de Ozimut guarda el historial de carreras y las analiza.</p>
          <p>Antes de la primera carrera, haz la <b>prueba de dos minutos</b> de la aplicación: con la pantalla bloqueada, comprueba que el
            teléfono registra bien. En algunos teléfonos Android hay que permitir que la aplicación funcione en segundo plano en los ajustes de
            batería; la prueba lo dice y abre la pantalla correcta.</p>`)}
        ${slide("Coach", "3. Vincular un dispositivo", html`
          <p>Un dispositivo siempre pertenece a una cuenta: sin cuenta no se registra nada. En « Familia y dispositivos », elige primero en « ¿Para quién? » la persona — tú o uno de tus hijos: cada una tiene sus propios dispositivos, sus propios seguidores y sus propios ajustes. Luego:</p>
          ${list([
            html`<b>un teléfono</b>: « Vincular un teléfono » muestra un código QR; se escanea en la aplicación Folloz del teléfono, « Vincular con Ozimut » (o se
              escriben sus 8 caracteres). El código sirve una vez y dura 15 minutos. El teléfono envía luego cada carrera a esta cuenta, hasta que la cuenta lo retire;`,
            html`<b>un reloj</b>: el reloj muestra un código de 6 caracteres; se escribe en « Vincular un reloj ». Un Apple Watch también se
              puede vincular desde el iPhone que lo acompaña;`,
            html`<b>Traccar Client</b>: « Traccar Client » da un código QR que se escanea desde los ajustes de Traccar Client (el icono arriba de la pantalla), no con la cámara del teléfono, o una dirección para pegar en « URL del servidor ».`,
          ])}
          <p>« Quitar » detiene un dispositivo al instante: ya no puede enviar posiciones.</p>`)}
        ${slide("Coach", "4. Las cuentas de los niños", html`
          <p>Un niño tiene su propia cuenta, que gestionan sus padres: sin dirección de correo electrónico ni contraseña. « Crear la cuenta de un
            niño » pide su nombre, sus apellidos y su año de nacimiento. Después, en el teléfono del niño, se vincula el teléfono a su cuenta; la
            aplicación puede abrirse directamente en el seguimiento (« Modo solo seguimiento »).</p>
          ${list([
            html`<b>El otro padre o madre</b>: « Invitar al otro padre o madre » da un enlace; abierto con su propia cuenta, gestiona al niño en
              igualdad.`,
            html`<b>Quién puede seguir</b>: cada persona tiene su propia lista. Bajo el nombre del niño, « Invitar a alguien a seguir a… » da un enlace de invitación, válido 7 días y una sola vez; la persona
              lo abre con su cuenta de Ozimut. Nadie sigue sin haber sido invitado, y un seguidor se puede quitar en cualquier momento.`,
            html`<b>Los ajustes</b>: con qué frecuencia se envían las posiciones cuando alguien mira (cada 30 s por defecto), la duración
              máxima de un seguimiento, el número al que propone llamar la pantalla de ayuda, y una zona: si el niño sale de ella, se envía una
              alerta.`,
          ])}
          <p>Cuando el seguimiento esté abierto a todos, nadie menor de 15 años podrá crear una cuenta solo: la crea su padre o su madre. A
            partir de los 15 años, el joven puede encargarse de su cuenta (« Gestionar yo mismo mi cuenta »); sus trazas siguen siendo suyas y
            sus padres pasan a ser personas que pueden seguirlo.</p>`)}
        ${slide("Coach", "5. Seguir en directo", html`
          <p>Un clic en una cuenta en « Seguir » abre su carrera sobre un mapa base (OpenStreetMap, nunca el mapa de orientación): la traza, el
            punto del corredor y la precisión de su posición, la duración, la distancia, la batería.</p>
          ${list([
            html`<b>El retraso</b>: el teléfono envía sus posiciones por paquetes (cada 30 s cuando alguien mira, cada 2 minutos si no: la
              batería dura más). Por eso la página reproduce la carrera con unos 40 s de retraso, de forma fluida y sin saltos.`,
            html`<b>Las alertas</b> llegan a los seguidores como notificaciones: salida, llegada, petición de ayuda, sin posición desde hace
              3 minutos, inmóvil desde hace 5 minutos, batería baja, vuelta a la salida, salida de la zona.`,
            html`<b>Terminar este seguimiento</b>: un padre o una madre puede detener el registro a distancia; el dispositivo se detiene en su
              siguiente envío.`,
          ])}`)}
        ${slide("Coach", "6. Mis trazas", html`
          <p>Cada carrera registrada se guarda 30 días; las abiertas en un análisis se guardan mientras tú las conserves. Para cada una: verla,
            descargarla en GPX, abrirla en el ${P("#/analyse-solo", "análisis individual")}, cambiarle el nombre, eliminarla.</p>
          ${list([
            html`<b>Importar</b>: un archivo GPX, FIT o TCX;`,
            html`<b>Importar desde Salud</b> (en la aplicación de iPhone): los entrenamientos de un Apple Watch o de otro reloj que escribe su
              recorrido en Salud;`,
            html`<b>Vincular Polar</b>: cada entrenamiento de un reloj Polar llega solo a « Mis trazas ».`,
          ])}
          <p>Una traza importada sigue siendo privada. Una carrera registrada solo la ven las personas que has invitado, o nadie si está marcada
            como privada.</p>`)}`,
    });
  }

  // ======================================================================================================
  // Orga (« El trazado », its other tab, is content/methods.*.js' tracerDoc)
  // ======================================================================================================
  const ORGA = [["qui", "Mis eventos"], ["evenement", "Crear un evento"], ["trace", "Trazado"], ["horaires", "Inscripciones y salidas"], ["direct", "Directo"],
    ["resultats", "Resultados"], ["analyses", "Análisis"],
    // Chronoz, the race timing: its tab is the administrators' only for now (pages/manage.js), and so are its chapters
    ...(admin ? [["chrono", "Chronoz"], ["chrono-app", "La aplicación Chronoz"]] : []), ["equipe", "El equipo"],
    // the clubs' websites: their builder (« Mon club › Site web ») is the administrators' only for now (SITES_OPEN), and so is this chapter
    ...(admin ? [["siteweb", "El sitio web del club"]] : [])];
  function orga() {
    return chapters(ORGA, {
      qui: () => html`
        ${slide("Orga", "Tus eventos", html`
          <p>Orga sirve a los clubes que organizan; aparece en cuanto te unes al equipo de un evento o creas uno, o si lo marcas, y se usa en ordenador.
            Es una sola página, ${P("#/orga", "Mis eventos")}: tus eventos pasados, de hoy y próximos —una carrera o un entrenamiento cada uno—, cada
            uno con las herramientas del organizador, en pestañas según su tipo:</p>
          ${list([
            html`<b>Competición</b> (individual o score) y <b>Entrenamiento abierto</b> — abierto a todos, a menudo de pago y cronometrado,
              fuera de los rankings: Trazado, Inscripciones y salidas, Directo, Resultados, Análisis, Equipo.`,
            html`<b>Competición de relevos</b>: Trazado, Directo, Análisis, Equipo (los resultados y la lista de salida de un relevo aún no se pueden subir).`,
            html`<b>Entrenamiento de club</b>: Trazado, Análisis, Equipo.`,
          ])}
          <p>Un evento se abre en la pestaña que corresponde a su fecha: Inscripciones y salidas antes de la carrera, Directo el mismo día, Resultados después; un
            entrenamiento, en su trazado antes de su fecha y en su análisis después.</p>
          <p>El mapa en sí se dibuja en ${M("carto", "Carto")}, un módulo aparte, abierto a cualquier cuenta: un mapa sirve para muchos eventos, y
            también se trabaja en él sobre el terreno, con el móvil.</p>
          <p>Solo el equipo de un evento —y los administradores de Ozimut— actúa como organizador de la competición que lleva: lista de salida,
            inscripciones y horarios, directo, enlace del seguimiento GPS, resultados, recorridos enviados desde el trazado, análisis de mapa. Una
            competición que ningún evento lleva no tiene organizador en Ozimut: para serlo, crea su evento, o pide unirte al equipo del evento que la
            lleva.</p>`)}`,
      evenement: () => html`
        ${slide("Orga", "Crear un evento", html`
          <p>«Crear un evento», arriba en la página, se hace en tres pasos:</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Tipo, país y fecha</b>Competición, Entrenamiento abierto o Entrenamiento de club, y luego su variante: Individual,
              Score / rogaine (los controles en el orden que se quiera) o, para una competición, Relevos — «✎ Modificar» los cambia después; un país al que te hayas unido; una fecha dentro de los últimos 60 días o los próximos 400.</div>
            <div class="mx-step"><b>¿En el calendario de la federación?</b>En Francia, una competición se vincula a su entrada en el calendario de la
              federación: la página propone las competiciones del día elegido, las de tu club primero, o «No está en el calendario».</div>
            <div class="mx-step"><b>El evento</b>Su nombre, lugar, club, disciplina, formato y sitio web, tomados del calendario cuando la competición
              figura en él.</div>
          </div>
          ${list([
            html`<b>La vinculación</b>: si eres miembro del club organizador de la competición —el club de tu última carrera conocida—, se hace en el
              acto. Si no, la confirma un administrador de Ozimut; mientras tanto el equipo puede formarse, pero las herramientas de la competición
              siguen cerradas.`,
            html`<b>Una competición, un evento</b>: una competición del calendario la lleva un solo evento como máximo. Si un equipo ya la gestiona, la
              página lo dice y propone pedir unirse a él. En cuanto un evento la lleva, los corredores ya no pueden subir archivos de resultados de
              ella: sus resultados son los de su equipo.`,
            html`<b>Fuera del calendario</b>: una competición que no figura en él, o todavía no, se crea sin vincular; aparece entonces en Arena con las
              competiciones de su país (un relevo, todavía no), sin que se publique quién la creó. Puede vincularse más tarde, mientras no se haya
              publicado nada con su propio nombre.`,
            html`«✎ Modificar», en la cabecera del evento, cambia su descripción, lo vincula al calendario o lo desvincula, o lo elimina.`,
          ])}`)}`,
      equipe: () => html`
        ${slide("Orga", "El equipo", html`
          <p>Cada evento tiene su equipo, y todos sus miembros tienen los mismos derechos: gestionan todo el evento, aceptan o retiran miembros, lo
            vinculan al calendario o lo desvinculan, y pueden eliminarlo. Quien crea el evento es su primer miembro. El trazado de recorridos tiene un equipo propio (ver «Trazado»).</p>
          ${list([
            html`<b>Nadie es añadido por otros</b>, ni por su nombre, ni por su licencia, ni por su correo electrónico: una persona pide entrar, en
              «Unirse a un equipo» (arriba en la página) o abriendo la dirección del evento, que la pestaña «Equipo» da para compartir. Puede
              añadir unas palabras para el equipo.`,
            html`<b>Un miembro responde</b>: cualquiera de ellos acepta o rechaza la solicitud, en la pestaña «Equipo». Los miembros reciben una
              notificación de cada solicitud, y la persona, de la respuesta.`,
            html`<b>Quién ve qué</b>: los miembros ven los nombres y los clubes de los demás y de quienes piden entrar; fuera del equipo solo se ven el
              nombre de pila y la inicial del apellido de dos miembros como máximo.`,
            html`<b>Salir</b>: un miembro deja el equipo cuando quiere; el último miembro elimina el evento en su lugar. En una competición del
              calendario, lo publicado se queda; una competición creada en Ozimut desaparece de Arena con lo que publicó allí.`,
          ])}`)}`,
      trace: () => html`
        ${slide("Orga", "Trazado: los recorridos del evento", html`
          <p>La pestaña «Trazado» vincula el evento con su trazado de recorridos. Todo lo que se hace en el trazado se explica en la pestaña
            ${D("tracer", "El trazado")} de esta documentación.</p>
          ${list([
            html`<b>Empezar el trazado</b> abre la página «Trazado» con un trazado nuevo preparado para el evento —su competición, o el nombre y la
              fecha del entrenamiento— y vinculado a él: solo falta dar el mapa. <b>Abrir el trazado</b> lo retoma después.`,
            html`<b>Un equipo propio</b>: el trazado conserva su equipo y sus roles —trazadores, controlador, lectores, invitados por un enlace— y,
              si quieres, su cifrado. Así los recorridos siguen siendo confidenciales hasta la carrera.`,
            html`<b>Los demás miembros del evento</b> solo ven que existe un trazado, quién lo empezó y cuántas personas hay en su equipo de
              trazado; para trabajar en él, piden que los inviten.`,
            html`Después de la carrera, el trazado publica sus recorridos, mapa incluido, en el análisis del evento (pestaña «Análisis»).`,
          ])}`)}`,
      horaires: () => html`
        ${slide("Orga", "Inscripciones y salidas", html`
          <p>La pestaña «Inscripciones y salidas» de una competición o de un entrenamiento abierto lleva, en tres pasos, de las inscripciones a la
            lista de salida; sigue siendo legible después de la carrera.</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Inscripciones</b>El formulario: las categorías y sus recorridos, las plazas, la apertura y el cierre (y las
              inscripciones tardías), los precios —por edad, federado o no, por categoría, el alquiler de pinza, las opciones, un tope por familia—, lo
              que se pide (pinza, año de nacimiento, nota) y cómo pagar (transferencia a la cuenta del club, en el lugar). Los corredores se inscriben
              en Arena; tú sigues la lista, inscribes a mano o importas un archivo (CSV, el de OE, IOF XML, Google Sheets).</div>
            <div class="mx-step"><b>Horarios</b>Sin horarios, con una parrilla que reservan los corredores (primera y última salida, intervalo,
              separación entre dos corredores del mismo club), un sorteo hecho en tu navegador o una lista de salida subida.</div>
            <div class="mx-step"><b>Lista de salida</b>Al cierre, los horarios pasan a ser la lista de salida publicada, publicada de nuevo tras cada
              cambio; exportaciones en IOF XML, CSV de OE y archivo para O Checklist.</div>
          </div>
          ${list([
            html`<b>Los pagos</b>: cada pagador tiene una referencia por evento («OZ-7K3F»); los marcas como pagados uno a uno, por referencia, por
              lotes o desde el extracto de tu banco (CSV, OFX, CAMT.053), leído en tu navegador sin enviarse. Los clubes que pagan por sus corredores
              lo hacen en una sola transferencia: su resumen está en «Mi club › Cuentas».`,
            html`Una lista de salida hecha en otro sitio se sigue pudiendo subir: IOF XML «StartList», CSV, tabla, HTML, PDF de OE o de MeOS, enlace de
              Google Sheets, primero leída y comprobada en tu navegador.`,
            html`Una vez publicada, la lista aparece en Arena, y cada corredor que lo ha pedido recibe su hora de salida por notificación o por correo
              electrónico.`,
          ])}`)}`,
      direct: () => html`
        ${slide("Orga", "Emitir en directo", html`
          <p>La pestaña «Directo» hace aparecer tus resultados en directo en Arena sin pasar por liveresultat. Allí se abre una emisión, vinculada desde
            el principio a la competición del evento. Después, a elegir:</p>
          <div class="mx-grid">
            <div class="mx-box" style="--c:var(--s1)"><h3>Desde MeOS</h3><p>El servicio «Resultados en línea» de MeOS envía él mismo sus resultados a
              la dirección, el número y la contraseña que indica la página; los tiempos parciales de los controles de radio llegan también.</p></div>
            <div class="mx-box" style="--c:var(--s3)"><h3>Desde un archivo</h3><p>Tu programa exporta la lista de resultados cada pocos segundos
              (IOF XML, HTML de OE o de MeOS); la página, abierta en el ordenador de la arena en Chrome o Edge, vuelve a leer ese archivo y envía lo que cambia.</p></div>
          </div>
          <p>La emisión se conserva después de la carrera: sus resultados, sus tiempos parciales y su lista de salida se quedan en Arena. Todavía es
            una versión de prueba: pruébala primero en un entrenamiento, o junto al directo habitual.</p>
          <p><b>El seguimiento GPS</b>: Ozimut no sigue a ningún corredor por GPS. Si tu competición usa un servicio de seguimiento (Loggator,
            GPSSeuranta, TracTrac, Livelox, Routechoices…), indica su enlace en esa misma pestaña: aparece en la competición en Arena, con sus
            resultados y su directo. Solo se publica el enlace.</p>`)}`,
      resultats: () => html`
        ${slide("Orga", "Subir los resultados", html`
          <p>La pestaña «Resultados» se abre el día de la carrera; «Subir los resultados» añade allí tu archivo, en tres pasos:</p>
          <div class="mx-steps">
            <div class="mx-step"><b>El archivo</b>Una exportación IOF XML de tu programa (la mejor opción: incluye los recorridos y los tiempos parciales),
              o el HTML de OE o de MeOS, o un PDF; comprimido en zip o no, 30 MB como máximo.</div>
            <div class="mx-step"><b>La comprobación</b>El archivo se lee en tu navegador, no se envía nada: resumen, resultados recorrido por recorrido,
              control de tiempos (bases mal sincronizadas, pinzas sin borrar) y todas las vistas del análisis.</div>
            <div class="mx-step"><b>La publicación</b>«Publicar» lo envía: la carrera aparece en Arena en pocos minutos, marcada como subida por el
              organizador, y ya no se busca en otros sitios. Una nueva subida sustituye a la anterior.</div>
          </div>`)}`,
      analyses: () => html`
        ${slide("Orga", "Preparar el análisis", html`
          <p>La pestaña «Análisis» abre por sí sola el análisis de mapa del evento y después sirve para gestionarlo. Se prepara
            recorrido por recorrido:</p>
          ${list([
            html`<b>El mapa</b>: una imagen, un PDF o un KMZ, guardado tal cual, sin pérdida de calidad.`,
            html`<b>Su calibración</b>: a partir de un KMZ, de un archivo de georreferenciación, de un IOF XML con coordenadas o de tu propio track.`,
            html`<b>El recorrido</b>: leído en el mapa, con el orden de los controles tomado del IOF XML de los recorridos, de tu track o de tus clics.`,
            html`<b>El acceso</b>: todas las cuentas, los miembros del club —y, si quieres, tus invitados de otros clubes o sin club, con un código; las demás cuentas ven el análisis en la lista, con la invitación a pedirte ese código— o una contraseña. «Ver como los corredores» muestra la página tal como ellos la
              verán.`,
          ])}
          <p>La página del análisis sirve para gestionarlo, no para analizar: la lista de recorridos, el mapa del elegido con su trazado para
            comprobarlo, la publicación (un análisis nuevo queda en borrador, que solo ven los organizadores; «Guardar sin publicar» lo deja así, «Guardar y
            publicar» lo abre a los corredores, «Guardar y publicar más tarde» lo abre solo el día y a la hora elegidos; los recorridos de un
            archivo OCAD depositado se añaden con esos mismos botones), lo que pueden hacer
            los corredores (añadir su track, exigir que todos los tracks sean visibles para todos, «Mis mapas», comentarios, variantes, vista 3D, vídeo, rutas
            calculadas) y el uso: las cuentas que lo han abierto, los tracks por recorrido — solo
            números, nunca quién.</p>
          <p>Los corredores lo encuentran en Coach («Análisis › Comparar con los demás corredores»). El trazado también puede publicar sus recorridos, mapa incluido, en un análisis de
            mapa (en el caso de una competición, después de la carrera).</p>`)}`,
      chrono: () => html`
        ${slide("Chronoz", "Cronometrar una carrera con Ozimut", html`
          <p>Chronoz es la herramienta de cronometraje de Ozimut: los inscritos, el sorteo de las horas de salida, la lectura de las tarjetas en
            meta, los tiques, los resultados, el arbitraje. Está en ${P("#/orga", "Mis eventos")}: abre un evento y luego su pestaña «Chrono»,
            justo antes de «Equipo». Las pestañas «Directo» y «Resultados» siguen ahí para quienes cronometran con otro programa. Chronoz existe
            también como aplicación para instalar, para trabajar sin Internet y conectar varios ordenadores: consulta
            ${CHAP("chrono-app", "La aplicación Chronoz")}.</p>
          <div class="mx-callout"><b>En pruebas, solo para administradores.</b> Por ahora la pestaña «Chrono» solo se muestra a los
            administradores de Ozimut. Chronoz nunca se ha probado todavía con estaciones SPORTident o Emit reales, ni con una impresora de
            tiques, ni con un MeOS real, y ninguno de sus archivos se ha enviado aún a una federación. Pruébalo en un entrenamiento o junto
            a tu programa habitual; todavía no le confíes solo una competición.</div>
          <p><b>La idea, en tres frases.</b> Cada puesto — un ordenador o un teléfono con Chronoz abierto — escribe lo que hace (una
            inscripción, una tarjeta leída, una corrección) como una operación en un mismo registro, el de la carrera. Los puestos se mantienen
            al día entre sí: por la copia en Ozimut cuando hay Internet, por la aplicación Chronoz en una red local — cada ordenador que la tiene se enlaza solo con los demás —, o por un
            archivo que se transporta. Sin conexión, cada puesto lo guarda todo y sigue: no se pierde nada, y todo se reúne cuando vuelve la
            conexión, en cualquier orden.</p>
          <p><b>La pantalla.</b> Arriba, el nombre del evento, el estado del material y de las conexiones (lectores, impresora, copia en Ozimut,
            ordenadores enlazados) y la hora. A la izquierda, los nueve puestos: Preparar, Secretaría, Salida, Meta, Seguimiento, Speaker, Juez,
            Controles, Cerrar (<kbd>Alt</kbd>+<kbd>1</kbd> a <kbd>Alt</kbd>+<kbd>9</kbd>). Bajo la barra, los botones del puesto abierto.
            Abajo, los contadores: inscritos, en carrera, tarjetas leídas, clasificados, puntos por resolver. Una tarjeta leída en cualquier
            puesto se guarda, se juzga, se anuncia con un pitido (agudo: todo va bien; grave: falta algo) y, si lo has pedido, se imprime.</p>`)}
        ${slide("Chronoz", "Preparar: el asistente en nueve pasos", html`
          <p>El puesto «Preparar» lleva el evento de cero a listo. Sus pasos se hacen en el orden que se quiera; un paso en el que algo impide
            empezar queda marcado.</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Evento</b>Nombre, fecha, lugar, club; «Tipo de carrera» (Individual, Carrera score, Relevos); «Reglas» (el
              país); «Sistema de cronometraje» (SPORTident o Emit); «Salidas»: a la hora de la lista de salida, en la base de salida (salida
              libre) o en masa; «Primera salida»; «Cierre de meta», tras el cual un corredor queda fuera de control. En la pestaña, el nombre,
              la fecha, el lugar y el club vienen del evento de Orga.</div>
            <div class="mx-step"><b>Recorridos</b>Importa el archivo del trazador (IOF XML), o «Nuevo recorrido»: su nombre, su longitud, su
              desnivel y sus controles en orden, los números de las bases separados por espacios (31 32 45 100).</div>
            <div class="mx-step"><b>Categorías</b>«Nueva categoría», «Una por recorrido» o «Categorías de edad» (las de las reglas elegidas;
              queda darles un recorrido). Cada una tiene su recorrido y, si se quiere, su primera salida, su intervalo, un tiempo máximo, una
              cuota; «Categoría sin clasificación» para una iniciación.</div>
            <div class="mx-step"><b>Inscritos</b>«Importar» un archivo, o «Nuevo corredor» uno a uno. El «Archivo federativo» ayuda a
              inscribir rápido y a encontrar los números de tarjeta (ver más abajo).</div>
            <div class="mx-step"><b>Equipos</b>Solo cuando una categoría se corre en equipo: relevos, parejas, patrullas (ver «Los formatos
              de carrera»).</div>
            <div class="mx-step"><b>Salidas</b>El «Sorteo» de las horas, la comprobación de la lista, la impresión de las listas de salida,
              la exportación IOF XML. No hace falta con salida en la base o en masa.</div>
            <div class="mx-step"><b>Material</b>Los lectores de tarjetas, la impresora de tiques y el «Ensayo».</div>
            <div class="mx-step"><b>Conexiones</b>El nombre del operador, la copia en Ozimut, el directo, los otros ordenadores de la arena y el
              código del evento, el archivo del evento.</div>
            <div class="mx-step"><b>Comprobar</b>Lo que impide empezar y lo que solo se aconseja, con «Ir» al paso en cuestión; después,
              «Abrir el puesto Meta».</div>
          </div>
          ${list([
            html`<b>Importar</b> acepta cualquier archivo y dice lo que contiene antes de añadirlo: IOF XML 3.0 (inscritos, lista de salida,
              recorridos, categorías, resultados), una tabla CSV — el archivo de la federación o de OE, reconocido por sus encabezados en
              francés, inglés o alemán —, un archivo de MeOS, un archivo de Chronoz (.chronoz). Lo que ya existe se completa, nunca
              se duplica: un corredor se reconoce por su licencia o, si no, por su nombre y su club.`,
            html`<b>El archivo federativo</b> (paso «Inscritos», «Cargar el archivo») es el archivo de federados de la federación, guardado en
              este ordenador: en la ficha de un corredor, escribe un nombre o un número de licencia y el resto se rellena. «Completar las
              tarjetas» da a los inscritos sin tarjeta el número que ese archivo les conoce.`,
            html`<b>El sorteo</b> se hace por recorrido (todos los corredores de un recorrido mezclados) o por categoría, con el intervalo, la
              «Separación entre corredores de un club», «Huecos libres» para las inscripciones tardías y «Conservar las horas ya dadas». El
              paso señala los corredores sin hora, las horas dadas dos veces en un recorrido y los corredores de un mismo club que se siguen.`,
            html`<b>El ensayo</b> («Material», «Empezar un ensayo») permite probar todos los puestos sin estropear nada: trabaja sobre una
              copia de la carrera, con «Leer una tarjeta ficticia», «Diez tarjetas» y «Una tarjeta desconocida» — algunas con un control que
              falta o sin llegada, para practicar cómo resolverlas. Nada se guarda ni se envía. Sin inscritos, crea una pequeña carrera
              inventada. «Salir del ensayo» vuelve a la carrera real.`,
          ])}`, "chrono-preparer")}
        ${slide("Chronoz", "El día de la carrera, puesto a puesto", html`
          ${list([
            html`<b>Secretaría</b>: encontrar a un corredor por su nombre, su club, su licencia, su dorsal o su número de tarjeta. Una tarjeta
              vacía puesta en el lector abre la ficha de quien la lleva, o una nueva inscripción con ese número. La ficha lleva la
              inscripción tardía («Nuevo corredor»), el tipo de inscripción, la «Cuota» y «Pagado», la «Tarjeta alquilada». Al lado: los
              inscritos sin tarjeta, «Por cobrar», las «Tarjetas alquiladas fuera», los inscritos sin categoría. La cinta imprime la lista
              «Por club» y abre las «Facturas por club».`,
            html`<b>Salida</b>: la hora, la próxima salida y los corredores minuto a minuto; para cada uno, «Presente» (✓) o ausente (✕).
              «Marcar los ausentes» marca a los que no se han señalado y cuya hora pasó hace cinco minutos — solo si se ha señalado a
              alguien. La cinta imprime la lista «Minuto a minuto».`,
            html`<b>Meta</b>: donde se leen las tarjetas. La última tarjeta se muestra en grande — el corredor, su estado, su tiempo, su
              puesto, su diferencia, los controles que faltan — con «Tique», «Corregir la tarjeta», «Ficha del corredor» y «No es este
              corredor». Debajo, la lista «Por resolver» y las «Últimas tarjetas leídas». «Tique automático» imprime el tique en cuanto se
              lee la tarjeta.`,
            html`<b>Seguimiento</b>: los resultados en curso «Por categoría» o «Por recorrido», y «En el bosque», los corredores que han
              salido y aún no han vuelto, de la salida más antigua a la más reciente. Un clic en un corredor muestra sus controles, con
              tiempos y puestos. La cinta imprime los resultados, con o sin tiempos parciales, y «Pantalla» los abre en letra grande para una
              pantalla de anuncios.`,
            html`<b>Speaker</b>: los «Últimos en llegar», los que van «En cabeza», los «Pasos por radio»; «Pantalla completa».`,
            html`<b>Juez</b>: el «Registro de cambios» — todo lo que se ha cambiado a mano desde la lectura de las tarjetas, por quién, a qué
              hora, en qué puesto —, las «Reclamaciones y decisiones», «Descalificar» con su motivo, «Exportar el registro».`,
            html`<b>Controles</b>: cada base según las tarjetas leídas — cuántos la han picado, cuántos debían y no lo han hecho, su estado
              («nunca picado: ¿averiado?», «hora incoherente», «falta a menudo»). «Añadir un control», y para cada uno sus puntos (carrera
              score), los «Otros números aceptados» (una base de sustitución) y «Control de radio». «Paso a mano» anota el paso de un
              corredor que un controlador comunica por teléfono.`,
            html`<b>Cerrar</b>: después de la carrera (ver más abajo).`,
          ])}`, "chrono-postes")}
        ${slide("Chronoz", "En meta: la lista «Por resolver»", html`
          <p>Chronoz nunca decide por ti: lo que necesita a alguien espera en la lista «Por resolver» del puesto Meta (un contador rojo lo
            señala en el puesto), cada línea con su botón.</p>
          <div class="table-wrap"><table class="data compact"><thead><tr><th>La línea dice</th><th>Qué significa</th><th>Qué hacer</th></tr></thead><tbody>
            <tr><td>Tarjeta n: nadie la lleva</td><td>Una tarjeta leída que ningún inscrito ha declarado.</td><td>«Asignar»: buscar al
              corredor (Chronoz dice a qué recorrido corresponde la tarjeta), «Nuevo corredor» o «Apartar».</td></tr>
            <tr><td>Tarjeta n: la llevan varios corredores</td><td>El mismo número está dado a varios inscritos.</td><td>«Asignar» al corredor correcto.</td></tr>
            <tr><td>Sin picada de meta, o de salida</td><td>El corredor no ha picado la base, o la base no ha respondido.</td>
              <td>«Ver la tarjeta»: dar la hora a mano.</td></tr>
            <tr><td>Falta un control (números)</td><td>Un control del recorrido no está en la tarjeta: el corredor tiene error de tarjeta.</td>
              <td>«Ver la tarjeta» para añadir la picada si la comprobación del control lo confirma; «Visto» para anotar que se ha comprobado.</td></tr>
            <tr><td>Sigue en carrera después del cierre</td><td>Ha salido, nunca se ha leído.</td><td>«Introducir la llegada»: una llegada o un estado a mano.</td></tr>
            <tr><td>n lecturas de tarjeta, cuenta la última</td><td>La tarjeta se ha leído varias veces.</td><td>«Abrir la ficha» si no era lo deseado.</td></tr>
            <tr><td>Control: hora incoherente para n corredores</td><td>Puede que la base esté mal ajustada.</td><td>Ver el puesto «Controles».</td></tr>
            <tr><td>Tarjeta alquilada por recuperar, importe por cobrar</td><td>Un recordatorio al paso del corredor.</td><td>«Devuelta», «Pagado».</td></tr>
          </tbody></table></div>
          ${list([
            html`<b>Corregir una tarjeta</b> («Contenido de la tarjeta»): quitar o añadir una picada, cambiar la salida o la llegada, cambiar
              el corredor. El contenido de la tarjeta en sí nunca se modifica: la corrección lo sustituye, queda anotada en el registro del
              juez, y «Volver a la tarjeta» la anula.`,
            html`<b>Introducir una llegada</b> (cinta, «A mano»): para un corredor cuya tarjeta se ha perdido o no se puede leer, su hora de
              llegada o su tiempo de carrera, y su estado. También queda anotada en el registro.`,
            html`<b>La ficha del corredor</b>, parte «Arbitraje»: un estado elegido a mano prevalece sobre lo que dice la tarjeta, y una
              «Corrección del tiempo» añade o quita segundos.`,
          ])}`, "chrono-traiter")}
        ${slide("Chronoz", "Los formatos de carrera", html`
          ${list([
            html`<b>Individual</b>: el caso sencillo, una categoría, un recorrido. Una categoría puede tener «Variantes» (sus nombres
              separados por «/»): la variante corrida se reconoce al leer la tarjeta.`,
            html`<b>Carrera score</b>: el tipo «Carrera score», un recorrido marcado «Recorrido score» (los controles se hacen en cualquier
              orden), el «Tiempo límite» y la «Penalización por minuto empezado» en «Evento», los puntos de cada control en «Controles»
              (vacío: un punto).`,
            html`<b>Relevos</b>: el tipo «Relevos»; en cada categoría, los «Recorridos de las postas» — una posta por «;», sus variantes
              separadas por «/» (A1/A2; B; C1/C2). El paso «Equipos» crea los equipos («Nuevo equipo»: su nombre, su club, su categoría, su
              dorsal, el corredor de cada posta; escribe un nombre, se proponen los inscritos sin equipo) o los importa; «Numerar» da los
              dorsales, categoría tras categoría («Primer dorsal», «Bloque por categoría»: 100 para 1, 101, 201…). <b>«Salida en masa de los
              rezagados»</b> (paso «Equipos» y puesto Salida): a la hora elegida, a partir de la posta indicada, los corredores cuyo
              compañero no ha llegado salen juntos; su tiempo corre desde esa hora, y su equipo se clasifica detrás de los que no se han
              relanzado. «Anular la salida en masa» lo deshace.`,
            html`<b>Parejas y patrullas</b>: en la categoría, «Equipos de» (2 para parejas) y «Corredores contados» — el tiempo del equipo es
              el de ese corredor en meta; vacío, cuentan todos y el tiempo es el del último.`,
            html`<b>Sprint eliminatorio</b> (paso «Salidas», «Mangas eliminatorias»): a partir de la clasificación de una calificación, Chronoz
              reparte a los corredores en mangas «en serpiente», para mangas de igual nivel; cada manga es una categoría aparte, con salida
              en masa («Número de mangas», «Corredores por manga», «Salida de la primera manga», «Minutos entre dos mangas»). La ronda
              siguiente toma los «Clasificados por manga» y, si se quiere, «Repescados por tiempo», los más rápidos de los no clasificados.
              Cada uno conserva su tarjeta: su próxima lectura va a su manga. Una ronda en la que ya se han leído tarjetas no se puede
              rehacer. El «Cuadro de mangas» imprime cada ronda y luego la clasificación final.`,
            html`<b>Varios días</b> (paso «Salidas» y puesto Cerrar): añade las etapas ya corridas, desde un archivo de resultados (IOF XML,
              OE, MeOS u Chronoz) o desde otro evento de este ordenador. La clasificación general suma los tiempos, o cuenta puntos
              (1000 al vencedor de cada etapa), sobre todas las etapas o solo las mejores («Etapas contadas»). Los corredores se reconocen
              por su licencia o, si no, por su nombre y su club. <b>«Salida a la caza»</b>, para el último día: el líder de la general por
              tiempo sale a la hora indicada, los demás con su retraso; más allá del «Retraso máximo», y para quienes les falta una etapa,
              salida a continuación a intervalo fijo.`,
          ])}`, "chrono-formats")}
        ${slide("Chronoz", "Listas y cuentas", html`
          ${list([
            html`<b>Las listas preparadas</b>: la lista de salida por categoría, por recorrido, minuto a minuto (para el equipo de salida) y
              por club; los resultados, con o sin tiempos parciales; el tique de cada corredor.`,
            html`<b>«Componer una lista»</b> (paso «Salidas», grupo «Imprimir»): tus propias listas de resultados, de salida o de inscritos —
              la agrupación (categoría, recorrido, club), las columnas y su orden, la ordenación, las categorías y los estados incluidos,
              solo los primeros de cada grupo (3 para los podios), los tiempos parciales, una página por grupo, el tamaño del texto, la
              orientación, líneas encima y debajo. La vista previa muestra la lista tal como se imprimirá; se imprime, se exporta como
              «Archivo CSV» o se abre en una «Pantalla». Una vez guardada (<kbd>Ctrl</kbd>+<kbd>S</kbd>), se conserva con el evento y aparece
              en «Mis listas» en los puestos Seguimiento y Cerrar.`,
            html`<b>«Facturas por club»</b> (puestos Secretaría y Cerrar): lo que debe cada club, cuotas de inscripción y tarjetas
              alquiladas. Se ajusta el «Precio de una tarjeta alquilada», el título, un «Prefijo de numeración», el encabezado del
              organizador y el pie de página (datos bancarios, plazo de pago); se marca un club como pagado; se imprime un club, todas las
              facturas o solo los clubes que deben algo; dos exportaciones CSV, resumen y detalle.`,
          ])}`, "chrono-listes")}
        ${slide("Chronoz", "Después de la carrera: Cerrar", html`
          ${list([
            html`<b>«Cómo va la carrera»</b>: los corredores que siguen en carrera, los inscritos que no han salido («Marcar como ausentes a
              los que no han salido»), las tarjetas leídas no asignadas a nadie, las tarjetas alquiladas sin devolver, lo que queda por
              cobrar.`,
            html`<b>«Antes de enviarlo a la federación»</b>: lo que le faltaría al archivo — corredores sin licencia, sin club o sin
              categoría, números de licencia de forma inesperada, categorías sin recorrido.`,
            html`<b>Los archivos de resultados</b>: el archivo de la federación — en Francia «Archivo FFCO», un CSV con el formato de OE
              2003, los resultados por recorrido, el que la federación recibe para su ranking; «IOF XML» 3.0, con los tiempos parciales
              (WinSplits, Livelox, otros programas); «MeOS», el evento para reabrirlo en MeOS; «Página web», los resultados y los tiempos
              parciales en una página para publicar en línea.`,
            html`<b>«Publicar en Ozimut»</b> envía los resultados a Arena › Resultados, como archivo del organizador: solo desde la pestaña
              (hay que haber iniciado sesión), para un evento vinculado a una competición del calendario. Sustituyen a los que ya habías
              subido allí.`,
            html`<b>El directo</b> se ajusta antes de la carrera: «Conexiones», «Emitir los resultados en directo en Ozimut» — los
              resultados aparecen en Arena › En directo, actualizados cada veinte segundos aproximadamente.`,
            html`<b>«Recordar las tarjetas»</b> anota en este ordenador la tarjeta de cada federado, para las próximas carreras.
              <b>«Guardar el archivo»</b> conserva toda la carrera en un archivo .chronoz, para archivarla.`,
            html`<b>Unos relevos</b> todavía no se publican en «Resultados», y sus archivos contienen los resultados posta a posta: aún no
              hay archivo de resultados por equipo. La clasificación de los equipos está en pantalla y en las listas impresas.`,
          ])}`, "chrono-cloturer")}
        ${slide("Chronoz", "El material", html`
          ${list([
            html`<b>Lector SPORTident</b>: conecta la estación maestra por USB y luego «Material», «SPORTident»; el navegador te pide que
              elijas su puerto y lo recuerda. «Poner en hora» ajusta el lector a la hora del ordenador. Hace falta Chrome o Edge en un
              ordenador — no Firefox ni Safari, ni un teléfono —, o la aplicación. Están previstas las tarjetas SI5 a SI11, SIAC y pCard.`,
            html`<b>Emit</b>: elige Emit como «Sistema de cronometraje» y luego «Emit» para un lector 250 o un MTR4. De un eScan o un eScan2
              («Emit eScan»), Chronoz solo recibe su estado y los pasos de emiTag, no el contenido de las tarjetas: Emit no publica su
              formato. Por tanto, una carrera con tarjetas Emit no se puede leer con un eScan; hace falta un 250 o un MTR4. Las demás
              unidades de Emit (ECU, ETS) no están admitidas.`,
            html`<b>Impresora de tiques</b>, «Imprimir en»: una impresora de tiques en puerto serie, USB o Bluetooth (los modelos corrientes,
              Epson y compatibles, reciben el tique directamente: elige su puerto y su velocidad); la impresora del sistema, con su ventana
              de impresión; y, en la aplicación, la impresora elegida sin ventana. Papel de 58 u 80 mm, «Imprimir el tique en cuanto se lee
              una tarjeta», «Tique de prueba».`,
            html`<b>Controles de radio</b>: marca «Control de radio» en la base (puesto «Controles»). Los pasos llegan por la aplicación, que
              escucha a los repetidores de radio, o se anotan con «Paso a mano»; el Speaker los muestra.`,
          ])}`, "chrono-materiel")}
        ${slide("Chronoz", "Varios puestos", html`
          <p>Un puesto solo, sin Internet, lo guarda todo él mismo. En cuanto hay varios, o para no depender de un único ordenador, el paso
            «Conexiones» ofrece tres medios, que se pueden combinar; «Comprobar» avisa mientras la carrera solo esté guardada en este
            ordenador.</p>
          <div class="mx-grid">
            <div class="mx-box" style="--c:var(--s1)"><h3>Copia en Ozimut</h3><p>En la pestaña, en cuanto hay Internet, cada operación se
              copia en Ozimut: otro ordenador que abra el mismo evento retoma la carrera, y no se pierde nada si este se avería. «Dar acceso
              a los demás puestos» crea una clave que viaja con la carrera: los puestos sin cuenta (la aplicación, un teléfono) intercambian
              entonces también con Ozimut, sin escribir nada.</p></div>
            <div class="mx-box" style="--c:var(--s3)"><h3>Los otros ordenadores de la arena</h3><p>La aplicación Chronoz, en cada
              ordenador de la arena que la tiene, los enlaza entre sí sin Internet: todos iguales, cada uno con su copia completa. Otro
              ordenador se une al evento una vez, con el «Código del evento» que aparece aquí; los teléfonos y las pantallas abren la
              dirección que se da aquí. En la pestaña, en un ordenador en el que funciona la aplicación: «Buscar la aplicación en este
              ordenador» (consulta más abajo, y ${CHAP("chrono-app", "La aplicación Chronoz")}).</p></div>
            <div class="mx-box" style="--c:var(--s2)"><h3>Archivo del evento</h3><p>«Guardar el archivo» pone toda la carrera en un archivo
              .chronoz, para llevarla en una memoria USB; «Cargar un archivo» lo añade a la carrera abierta, sin duplicar nada. En Chrome o
              Edge, «Llevar un registro en una carpeta» escribe además cada operación en una carpeta del ordenador.</p></div>
          </div>
          <p>El «Nombre del operador» (paso «Conexiones») se anota con cada cambio, para el registro del juez.</p>`, "chrono-liaisons")}
        ${slide("Chronoz", "Los ordenadores de la arena", html`
          <p>Con la aplicación Chronoz, todos los ordenadores de la arena son iguales: no hay ordenador principal ni ordenador central
            que elegir. Cada aplicación anuncia en la red local los eventos que tiene; dos aplicaciones que tienen el mismo evento se enlazan
            solas, cada una guarda su copia completa y su registro, y un ordenador que vuelve recupera lo que se ha perdido. Basta con que
            cada ordenador alcance al menos a otro.</p>
          ${list([
            html`<b>El código del evento</b>: seis letras y cifras, creado con el evento, que aparece en grande en Preparar › Conexiones. Otro
              ordenador tiene que conocerlo para enlazarse; nunca se anuncia en la red.`,
            html`<b>Unirse desde otro ordenador</b>: instalar la aplicación y abrirla; su inicio › «En la red» › el evento › su código, una
              sola vez. Después ese ordenador se enlaza solo, en cada arranque.`,
            html`<b>Teléfonos y pantallas</b> (speaker, resultados, juez, lista de salida): nada que instalar, su navegador abre la dirección de
              un ordenador en el que funciona la aplicación, que da Preparar › Conexiones. No pueden leer tarjetas ni imprimir en una
              impresora de tiques en puerto serie: los navegadores lo prohíben a esas páginas locales.`,
            html`<b>La pestaña «Chrono» de Ozimut</b> se enlaza con la aplicación de su propio ordenador («Buscar la aplicación en este
              ordenador»), nunca con la de otro: una página https no puede hablar con una página local en http.`,
            html`<b>¿No aparece un ordenador?</b> Algunas redes (wifi pública, red de un colegio) bloquean los anuncios: en Preparar ›
              Conexiones, indica la dirección y la clave de la otra aplicación (su menú Ayuda › Acerca de).`,
          ])}
          <div class="mx-grid">
            <div class="mx-box" style="--c:var(--s3)"><h3>Sin Internet</h3><p>Instala la aplicación en cada ordenador que lea tarjetas o
              imprima tiques; crea (o importa) el evento en uno de ellos; en cada uno de los demás, inicio › «En la red» › el evento › su
              código. Los teléfonos y las pantallas abren la dirección que da Conexiones.</p></div>
            <div class="mx-box" style="--c:var(--s1)"><h3>Con Internet</h3><p>La pestaña «Chrono» en todas partes, al día gracias a la copia
              en Ozimut; o la aplicación, que añade la impresión silenciosa de los tiques — directamente en la impresora elegida, sin ventana
              de impresión — y una copia de la carrera en el disco del ordenador.</p></div>
          </div>
          <p>Estos enlaces solo se han probado entre varias aplicaciones de un mismo ordenador, todavía no entre ordenadores reales en la red de
            una arena. Los detalles: ${CHAP("chrono-app", "La aplicación Chronoz")}.</p>`, "chrono-arene")}
        ${slide("Chronoz", "Las reglas por país y los límites", html`
          <p>Las «Reglas» del evento fijan las categorías de edad, las costumbres del sorteo, los tipos de inscripción (federado, licencia de
            día, federado de otra federación, sin licencia) y el archivo de la federación.</p>
          <div class="table-wrap"><table class="data compact"><thead><tr><th>Reglas</th><th>Categorías de edad</th><th>Sorteo</th><th>Resultados y archivo</th></tr></thead><tbody>
            <tr><td>Francia (FFCO)</td><td>H y D</td><td>Por recorrido, nunca dos corredores de un club seguidos</td><td>Por recorrido; «Archivo FFCO»</td></tr>
            <tr><td>Canadá (Orienteering Canada)</td><td>M y F</td><td>Por categoría, sin regla de club</td><td>Por categoría</td></tr>
            <tr><td>Reglas de la IOF (otros países)</td><td>M y W</td><td>Por categoría, nunca dos corredores de un club seguidos</td><td>Por categoría</td></tr>
          </tbody></table></div>
          <p>Estas costumbres son solo los valores propuestos: el sorteo y Seguimiento dejan elegir por recorrido o por categoría.</p>
          <p><b>Lo que Chronoz todavía no hace, o todavía no ha demostrado</b>:</p>
          ${list([
            html`ninguna prueba con material real (estaciones SPORTident o Emit, impresora de tiques) ni con un MeOS real;`,
            html`el contenido de las tarjetas Emit leídas por un eScan o un eScan2;`,
            html`un archivo de resultados por equipo para los relevos, y la publicación de unos relevos en «Resultados»;`,
            html`la pestaña para otros que no sean los administradores.`,
          ])}
          <p>La instalación de la aplicación, el enlace de los ordenadores de la arena, la impresión directa y los controles de radio se describen en
            ${CHAP("chrono-app", "La aplicación Chronoz")}.</p>`, "chrono-regles")}`,
      "chrono-app": () => appDoc("La aplicación Chronoz"),
      siteweb: () => html`
        ${slide("El sitio web del club", "Un sitio web público que Ozimut mantiene al día", html`
          <p>Un club, un comité, una federación regional o un evento puede tener su sitio web público en la dirección
            <b>ozimut.com/nombre-del-club</b>. Se construye en ${P("#/monclub?onglet=site", "Mi club › Sitio web")}: <b>páginas</b> hechas
            de <b>bloques</b> y un <b>tema</b> para la apariencia. La mitad de los bloques están <b>alimentados por Ozimut</b>: la agenda,
            los entrenamientos, los resultados y el palmarés se actualizan solos, de modo que el sitio sigue vivo sin que nadie escriba. El
            sitio tiene además un <b>área de socios</b> (ozimut.com/nombre-del-club/membres) que sustituye lo que los clubes guardan hoy tras
            una contraseña: inscripciones a carreras, directorio, documentos, coche compartido, mensajes.</p>
          <div class="mx-callout"><b>En pruebas, solo para administradores.</b> Por ahora la pestaña «Sitio web» de Mi club solo se muestra a
            los administradores de Ozimut, que construyen los primeros sitios con los clubes. Los sitios publicados, en cambio, están
            abiertos a todos, sin cuenta.</div>
          <p>La herramienta tiene ocho apartados: Panel (la dirección y su código QR, el estado del sitio, las visitas, las últimas
            acciones), Páginas, Apariencia, Noticias, Imágenes, Equipo del sitio, Ajustes y Publicación. <b>El club es el editor de su
            sitio</b>: su aviso legal (Ajustes) nombra a la asociación y a su director de la publicación; Ozimut lo aloja.</p>`, "siteweb-intro")}
        ${slide("El sitio web del club", "Quién hace qué", html`
          ${list([
            html`<b>Webmaster</b>: construye y publica el sitio — páginas, apariencia, ajustes, artículos, imágenes.`,
            html`<b>Redactor</b>: escribe los artículos. Si «Revisar los artículos de los redactores antes de publicarlos» está marcado
              (Equipo del sitio), los envía a revisión y un webmaster los publica; si no, los publica él mismo.`,
            html`<b>Responsable</b>: todos los derechos sobre el club, su sitio incluido.`,
            html`Los roles se dan en «Socios y roles» de Mi club, con un enlace de invitación como los demás. El registro del sitio (Equipo
              del sitio) guarda quién publicó o cambió qué, y cuándo.`,
          ])}`, "siteweb-roles")}
        ${slide("El sitio web del club", "Las páginas y los bloques", html`
          <p>«Añadir una página» parte de un modelo — páginas de un club, de un comité o una federación, de un evento — cuyos bloques ⚡ se
            rellenan enseguida con lo que Ozimut sabe del club. Cada bloque se añade, se mueve, se oculta o se reserva a los socios; la vista
            previa muestra la página tal como será.</p>
          <div class="mx-grid">
            <div class="mx-box" style="--c:var(--s1)"><h3>Redactados por el club</h3><p>Tú escribes el contenido: texto, fotos, galería,
              equipo, patrocinadores, preguntas frecuentes, formulario de contacto… Los mensajes del formulario van por correo al
              destinatario elegido para cada asunto (si no, a los responsables), y la respuesta va directamente al visitante.</p></div>
            <div class="mx-box" style="--c:var(--s2)"><h3>Alimentados por Ozimut ⚡</h3><p>Se mantienen al día solos: próximas carreras y
              entrenamientos, inscripciones abiertas, resultados del fin de semana, palmarés, cifras del club, mapas, análisis abiertos, una
              carrera en directo ahora mismo. Un comité o una federación regional tiene los suyos, a la escala de su territorio.</p></div>
          </div>
          ${list([
            html`<b>Lo que los bloques ⚡ muestran de los socios</b> (Ajustes › Datos publicados): los resultados tal como los publican los
              organizadores y la federación, solo durante el periodo público; nunca un corredor anonimizado; los menores con su nombre y la
              inicial del apellido (o el nombre completo, si el club lo elige); la clasificación solo a los socios con la sesión iniciada, a
              todos o a nadie. «Corredores que nunca se muestran» retira a un corredor de todos los bloques: es lo que hace el webmaster
              cuando un socio lo pide.`,
            html`<b>Los idiomas</b>: un sitio puede leerse en varios idiomas; cada bloque se traduce en su formulario.`,
          ])}`, "siteweb-blocs")}
        ${slide("El sitio web del club", "Apariencia, noticias e imágenes", html`
          ${list([
            html`<b>Apariencia</b>: seis temas listos (Sotobosque, Sprint, Institución, Revista, Mapa, Noche), luego los colores — tomados del
              logo si quieres —, las fuentes, el redondeo, el espaciado, la cabecera, el motivo. Los contrastes se comprueban en claro y en
              oscuro, y «Corregir» los hace legibles. El visitante elige claro u oscuro.`,
            html`<b>Noticias</b>: los artículos del sitio, que aparecen en los bloques «Noticias» y en el canal del sitio — título, resumen,
              texto, imagen de portada, categorías, autor mostrado; un artículo puede fijarse arriba.`,
            html`<b>Imágenes</b>: reducidas a 2400 píxeles antes de subirlas. Da a cada una un texto alternativo (lo que muestra, para los
              lectores de pantalla) y su crédito. Una foto en la que se reconoce a menores solo se publica con el permiso de sus padres:
              marca entonces «Menores: autorización comprobada». El club responde de las fotos y los nombres que publica. Un sitio dispone de
              500 MB para sus imágenes y sus artículos.`,
          ])}`, "siteweb-apparence")}
        ${slide("El sitio web del club", "Publicar", html`
          <p>El borrador se guarda solo y no cambia el sitio en línea hasta que publicas. «Publicación» muestra los cambios desde la última
            publicación, «Ver el borrador como un visitante» y luego «Publicar ahora», con una nota para el registro.</p>
          ${list([
            html`<b>Las versiones</b>: se guardan las 30 últimas publicaciones; «Recuperar como borrador» recupera una, sin publicarla.`,
            html`<b>Retirar el sitio de Internet</b>: la dirección muestra «sitio no encontrado»; el borrador y las versiones se conservan.`,
            html`<b>Cambiar la dirección</b> (Ajustes): la dirección antigua sigue llevando al sitio.`,
            html`<b>Las visitas</b> (Panel): contadas por día y por página, con el sitio del que vienen los visitantes, sin cookies ni datos
              personales.`,
          ])}`, "siteweb-publier")}
        ${slide("El sitio web del club", "Los sitios de eventos", html`
          <p>Una carrera o un fin de semana puede tener su propio sitio, en la dirección del club seguida de su nombre
            (ozimut.com/nombre-del-club/nombre): Ajustes › Sitios de eventos › «Crear el sitio del evento». Sus fechas y su lugar (Ajustes ›
            El evento) deciden lo que muestra <b>antes</b> (el anuncio, las inscripciones), <b>durante</b> (el directo, las salidas) y
            <b>después</b> de la carrera (los resultados, las fotos), y sus bloques ⚡ se alimentan de las inscripciones y el directo del
            evento de Orga.</p>`, "siteweb-evenements")}
        ${slide("El sitio web del club", "El área de socios", html`
          <p>El área de socios se abre a los socios del club que han iniciado sesión con su cuenta de Ozimut (Ajustes › Área de socios la
            activa). Contiene el Inicio, las Inscripciones a carreras, los Entrenamientos, el Directorio, Mi perfil (teléfono y correo
            mostrados o no, pinzas SportIdent, foto, una persona a la que avisar en caso de urgencia — solo la ven los responsables), los
            Documentos reservados, Coche compartido y anuncios, y los Mensajes por grupos (todos, jóvenes, competidores, junta).</p>
          <p><b>Las inscripciones a carreras, para el responsable de inscripciones</b> (un responsable o un organizador del club):</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Abrir la recogida</b>«Abrir una carrera a las inscripciones del club» busca la carrera en la agenda de
              Ozimut (nombre, fecha, lugar y cierre de la federación incluidos); si no, «Recogida libre». Indicas los recorridos, el cierre del
              club (propuesto tres días antes del de la federación), las opciones (coche compartido, alojamiento, comida), las tarifas y unas
              palabras para los socios. Una recogida de «Relevos» solo pregunta la disponibilidad.</div>
            <div class="mx-step"><b>Los socios se inscriben</b>Cada uno se inscribe, o inscribe a uno de «Mis corredores» (su familia) o a
              otro socio del club: el recorrido se elige en la lista, la pinza ya está rellenada (o «alquiler»), con las opciones y una
              observación. Una inscripción por persona; cada uno retira o corrige las suyas.</div>
            <div class="mx-step"><b>Comprobar y exportar</b>En el cierre del club, «Comprobaciones antes del envío» señala lo que falta —
              pinza, licencia, categoría, recorrido — y las peticiones fuera de plazo, que aceptas o no. «Exportar para teclear» da la lista en
              el orden del formulario de la federación: licencia, apellido, nombre, categoría, recorrido, pinza (para copiar en una hoja de
              cálculo, o en CSV).</div>
            <div class="mx-step"><b>Teclear y marcar</b>La tecleas en el sitio de la federación y luego «Marcar como enviada»: se anotan tu
              nombre y la hora. Ozimut no envía nada a la federación.</div>
          </div>
          ${list([
            html`<b>Después del envío</b>: una inscripción añadida o modificada se señala «Añadida tras el envío» o «Modificada tras el
              envío»; una inscripción retirada queda, marcada «anúlala en el sitio de la federación», hasta que la borras. Después del cierre
              del club, una inscripción llega como «Petición fuera de plazo».`,
            html`Si el organizador recoge las inscripciones en Ozimut (una casilla de la recogida), no hay nada que volver a teclear: la lista
              del club puede enviársele tal cual.`,
          ])}`, "siteweb-membres")}
        ${slide("El sitio web del club", "Retomar el contenido de un sitio existente", html`
          <p>Para los primeros clubes, los administradores de Ozimut retoman el contenido de su sitio actual: «Importar un sitio» (Ajustes)
            toma un archivo site.json — el documento del sitio —, sus imágenes y, si lo hay, un posts.json (los artículos); en el documento,
            una imagen se escribe «file:» seguido del nombre de su archivo. Las imágenes van a Imágenes, los artículos se crean como
            borradores, el borrador del sitio se sustituye — <b>no se publica nada</b>: el webmaster del club lo revisa todo antes de
            publicar. El club conserva sus derechos sobre sus textos y fotos; solo se retoman con su permiso.</p>`, "siteweb-import")}`,
    });
  }

  // ======================================================================================================
  // Carto (« Cartographier », the map editor: a module of its own since 2026-11-12)
  // ======================================================================================================
  const CARTO = [["carte", "El mapa"], ["donnees", "Los datos"], ["terrain", "Sobre el terreno"], ["imprimer", "Imprimir y compartir"],
    ["equipe", "En equipo"]];
  function carto() {
    return chapters(CARTO, {
      carte: () => html`
        ${slide("Carto", "Un mapa en el navegador", html`
          <p>${P("#/carto", "Carto")} dibuja y actualiza mapas de orientación en el navegador, como OCAD u OpenOrienteering Mapper: nada que instalar.
            Basta con una cuenta, sin activar Orga, en ordenador y en móvil. Todavía es una versión alfa, en construcción: guarda una copia de tus archivos.</p>
          <p>La pantalla del mapa se abre enseguida, vacía, y encima tres opciones:</p>
          ${list([
            html`<b>Mapa nuevo</b>: sprint o bosque, con el juego de símbolos de la IOF adecuado (ISSprOM 2019-2 o ISOM 2017-2), colocado en el lugar
              elegido —unas coordenadas o tu posición— en la cuadrícula del país.`,
            html`<b>Importar un mapa</b>: un archivo OCAD (versiones 6 a 2018), OpenOrienteering Mapper (.omap, .xmap) u Ozimut (.ozmap). Guardado de
              nuevo en OCAD, el archivo conserva idéntico todo lo que no has modificado; lo que un formato no sabe conservar se indica al importar y
              al exportar.`,
            html`<b>Abrir un mapa</b>: los tuyos y aquellos de cuyo equipo formas parte.`,
          ])}
          <p>La cinta sigue el trabajo: Dibujar, Editar, Fondos, Datos, Terreno, Comprobar, Maquetación, Imprimir, Equipo. Los símbolos están a la
            izquierda, dibujados como en el mapa. Dibujas en líneas rectas, en curvas o a mano alzada, ajustándote a los puntos y líneas cercanos;
            rellenas una superficie con un clic entre las líneas que la rodean, cortas, unes, suavizas. Los símbolos y los colores, tintas planas
            incluidas, se editan en «Maquetación». «Comprobar» señala lo que queda por debajo de los tamaños mínimos de la IOF, y «Generalizar» te guía,
            paso a paso, hacia otra escala.</p>`)}`,
      donnees: () => html`
        ${slide("Carto", "Partir de los datos abiertos", html`
          <p>Un mapa nuevo no tiene que empezar de cero. En «Datos», Carto busca para la zona del mapa:</p>
          ${list([
            html`<b>Las curvas de nivel</b>, según el modelo del terreno del país (el IGN en Francia, swisstopo en Suiza, el USGS en Estados Unidos,
              NRCan en Canadá, LINZ en Nueva Zelanda), y en otros lugares según un modelo mundial.`,
            html`<b>OpenStreetMap</b>: carreteras, caminos, edificios, agua, muros y vallas, clasificados en los símbolos del mapa.`,
            html`<b>Los datos nacionales</b>: la BD TOPO del IGN en Francia, swissTLM3D en Suiza, las carreteras, el agua y los edificios de The
              National Map en Estados Unidos.`,
            html`<b>El plano urbano (sprint)</b>, para un mapa de sprint en Francia: el mapa que el generador de las carreras de Virtuoz hace a partir
              del LiDAR del IGN, su BD TOPO, la foto aérea y su infrarrojo, el catastro y OpenStreetMap, según las reglas de un cartógrafo — el
              espacio viario público pavimentado hasta los límites de las parcelas, el borde de las zonas pavimentadas y los bordillos, aceras y
              carriles bici como líneas a su anchura, escaleras a su anchura, la red de caminos conectada, los edificios adosados unidos, la
              vegetación y los árboles aislados leídos del LiDAR, muros y vallas franqueables o no según su altura, los jardines privados en oliva
              con un « límite por confirmar » (995, violeta, nunca impreso) donde no se conoce ningún muro, valla ni seto, las instalaciones
              deportivas y curvas de nivel cortadas solo en los edificios. Se calcula en los servidores de Ozimut en varios minutos: puedes seguir
              trabajando o cerrar la página, llega como borrador la próxima vez que abras el mapa. Los objetos de OpenStreetMap se guardan en
              símbolos ocultos (990, 991). Un « Mapa nuevo » de sprint lo usa en Francia; en otros lugares, OpenStreetMap.`,
            html`<b>El LiDAR</b>, donde hay un LiDAR nacional abierto (Francia, Suiza, Estados Unidos, Canadá, Nueva Zelanda): el relieve, los
              cortados y la vegetación que karttapullautin saca de él, a la equidistancia del mapa, con curvas de ayuda densas si se desea (ver más
              abajo). Las teselas se calculan a petición, en unos minutos; una barra indica cómo va el cálculo.`,
          ])}
          <p>Todo llega <b>como borrador</b>, en una parte aparte: aceptas lo que está bien y rechazas el resto, objeto por objeto o de una vez. Los
            datos abiertos son un punto de partida; el terreno se levanta sobre el sitio. Donde un país aún no tiene sus datos, Carto lo dice y
            propone pedir que se añadan.</p>
          <p>Los <b>fondos</b> se colocan bajo el mapa: una foto aérea o un mapa en línea según el país, una imagen o un PDF georreferenciado, un
            track GPS.</p>`)}
        ${slide("Carto", "El LiDAR y karttapullautin", html`
          <p>El relieve, los cortados y la vegetación del LiDAR los calcula <b>karttapullautin</b>, el software libre (licencia GPL-3) de Jarkko
            Ryyppö, el de MapAnt. Ozimut lo descarga de su propia publicación y lo ejecuta tal cual en servidores de cálculo, tesela de 1 km a
            tesela; cada tesela se calcula una vez y luego sirve a todos los cartógrafos
            (<a href="https://github.com/karttapullautin/karttapullautin" target="_blank" rel="noopener">github.com/karttapullautin</a>).</p>
          ${list([
            html`<b>La equidistancia</b> sigue la norma del mapa: 2 o 2,5 m para un mapa de sprint (ISSprOM), 2,5 o 5 m para un mapa de bosque
              (ISOM). A 5 m, karttapullautin añade curvas auxiliares a media equidistancia donde el relieve las pide.`,
            html`<b>Las curvas de ayuda</b>: las curvas «basemap» de karttapullautin, cada 0,5 m (cada metro bajo curvas de 5 m), llegan en violeta
              claro a una parte propia, «Curvas de ayuda (LiDAR)», que se oculta a voluntad, y nunca se imprimen (símbolo 996, un auxiliar).
              Muestran las formas entre dos curvas: sobre ellas se dibujan a mano las curvas auxiliares, los pequeños montículos y las pequeñas
              depresiones.`,
            html`<b>Los puntos leídos</b>: karttapullautin conserva una parte de los puntos de la nube (<code>thinfactor</code>), ajustada a su
              densidad para conservar unos 6 por m², del 15 al 20 % de los puntos del IGN. Medido en dos teselas del IGN (la ciudad y los bosques de
              Gif-sur-Yvette, el bosque de Fontainebleau): la misma vegetación, las mismas curvas, algunos cortados pequeños menos, y una tesela
              calculada en 20 a 45 s en lugar de 40 a 70 s (la lectura del archivo LiDAR sigue).`,
            html`<b>Los demás ajustes</b> son los de karttapullautin 2.15.4; la ventana «LiDAR» los enumera con lo que hacen: suavizado y
              acentuación de las curvas, selección de los montículos, pendiente de un cortado franqueable (1,15 m por metro) e infranqueable (2 m
              por metro), alturas del terreno abierto y de la vegetación, umbral de las rayas de sotobosque. No se cambian en Carto, ya que una
              tesela sirve a todos; karttapullautin también se puede usar en el propio ordenador, con ajustes propios.`,
          ])}`)}`,
      terrain: () => html`
        ${slide("Carto", "Sobre el terreno, con el móvil", html`
          <p>En un móvil o una tableta, Carto se abre en la pestaña «Terreno», con botones del tamaño del dedo:</p>
          ${list([
            html`<b>«Mi posición»</b>, encima de los botones de zoom: tu posición GPS en el mapa y su precisión (abajo, «GPS ± 6 m»). El mapa la
              sigue hasta que lo mueves, y vuelve a ella con un toque en el botón; la pantalla sigue encendida mientras se muestra. La brújula
              gira el mapa como el terreno que tienes delante;`,
            html`<b>el track</b> de tu recorrido («Grabar el track»), con su longitud a la vista mientras se graba, guardado como fondo GPX;`,
            html`<b>fotos y notas</b> fijadas en el mapa, donde estás; un toque en una chincheta vuelve a abrir la nota, para marcarla «Hecho» o
              eliminarla;`,
            html`<b>dibujar con el dedo</b>: un toque elige un objeto, un dedo mueve el mapa, dos dedos hacen zoom. Mientras dibujas, una barra al
              pie del mapa ofrece «Deshacer punto», «Descartar» y «Terminar» — lo que hacen Retroceso, Escape e Intro en un teclado; con la
              herramienta de vértices, un punto tocado se quita o cambia de esquina a curva del mismo modo. El símbolo en mano aparece en el
              botón de la lista de símbolos, que se cierra en cuanto se elige un símbolo;`,
            html`<b>una copia sin conexión</b> del mapa: sin red sigues dibujando, y lo guardado se envía en cuanto vuelve la red.`,
          ])}`)}`,
      imprimer: () => html`
        ${slide("Carto", "Imprimir y compartir", html`
          ${list([
            html`<b>La maquetación</b>: la zona impresa, las líneas del norte magnético, la escala gráfica, la leyenda, los logotipos, los créditos,
              un código QR.`,
            html`<b>Imprimir</b>: un PDF vectorial en CMYK; para una imprenta offset, las tintas planas del mapa y las separaciones, una página por
              plancha con sus marcas de registro —el mismo motor que el del trazado de recorridos—.`,
            html`<b>Exportar</b>: OCAD, OpenOrienteering Mapper, .ozmap (el formato de Ozimut, que conserva todo lo necesario para volver a OCAD),
              una imagen PNG con su archivo de georreferenciación, un KMZ.`,
            html`<b>Hacia las otras herramientas</b>: el mapa pasa con un clic al trazado de recorridos o a ${P("#/mes-cartes", "Mis mapas")}.`,
          ])}`)}`,
      equipe: () => html`
        ${slide("Carto", "Cartografiar en equipo", html`
          <p>Un mapa tiene su equipo: se invita por un enlace, como cartógrafo (que dibuja) o como lector; a nadie se le busca por su nombre o su
            dirección de correo. Varios cartógrafos trabajan a la vez: cada uno ve dónde están los demás y se reserva un <b>sector</b>, un
            rectángulo que los demás no modifican; los cambios hechos a la vez se fusionan objeto por objeto.</p>
          <p>Cada 30 minutos de trabajo, o cuando le das un nombre, se guarda una versión que se puede restaurar; los comentarios se fijan en el
            mapa. Una cuenta eliminada cede sus mapas al primer cartógrafo de su equipo.
            ${P("#/compte/confidentialite", "Normas del sitio y privacidad")} dice qué se guarda.</p>`)}`,
    });
  }

  const LABELS = { site: "El sitio", arena: "Las competiciones", coach: "Coach", orga: "Las herramientas", carto: "Carto" };
  return { LABELS, LEDE, ARENA, COACH, ORGA, CARTO, site, arena, coach, orga, carto };
}
