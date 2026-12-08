// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The documentation of Chronoz, in Spanish (app.fr.js is the reference: the same sections under the same ids and parts,
// organised by station). Plain data read by the application's own page (src/ui/appdoc.js) and by Orga's documentation on
// ozimut.com (content/guide.*.js).
export default {
  title: "Chronoz",
  lede: "El cronometraje de carreras de orientación: inscritos, sorteo de salidas, lectura de tarjetas, resultados, arbitraje. Este manual sigue los puestos de la pantalla, de la preparación al cierre; es el mismo en la aplicación (Ayuda › Documentación) y en la documentación de Orga en ozimut.com.",
  parts: [
    { id: "start", title: "Primeros pasos" },
    { id: "posts", title: "Los puestos, uno a uno" },
    { id: "more", title: "Para ir más lejos" },
    { id: "app", title: "La aplicación en el ordenador" },
  ],
  sections: [
    { id: "what", part: "start", title: "Para qué sirve Chronoz", html: `
      <p>Chronoz es lo que los clubes llaman un programa de gestión de carreras: lleva los inscritos, sortea las horas de salida, lee las
        tarjetas en meta, imprime los tiques, calcula y publica los resultados, y guarda la huella de todo lo que se ha corregido a mano.</p>
      <p>Existe en dos formas, que muestran las mismas pantallas:</p>
      <ul>
        <li><b>la pestaña «Chrono»</b> de un evento de Orga, en ozimut.com, para preparar en casa y cronometrar donde hay Internet;</li>
        <li><b>la aplicación Chronoz</b>, que se instala en un ordenador: funciona <b>sin Internet</b>, <b>enlaza los ordenadores de la
          arena</b> entre sí, escribe cada operación en un <b>registro</b> en el disco, imprime los tiques <b>sin ventana de impresión</b> y
          recibe los <b>picados por radio</b>.</li>
      </ul>
      <p><b>La idea, en tres frases.</b> Cada puesto — un ordenador o un teléfono con Chronoz abierto — escribe lo que hace (una inscripción, una
        tarjeta leída, una corrección) como una operación en el registro de la carrera. Los puestos se mantienen al día entre sí: por la copia en
        Ozimut cuando hay Internet, por la aplicación en una red local, o por un archivo que se transporta. Sin conexión, cada puesto lo guarda
        todo y sigue: no se pierde nada, y todo se reúne cuando vuelve la conexión, en cualquier orden.</p>
      <p><b>Un programa libre.</b> Chronoz se publica bajo la Mozilla Public License 2.0 (MPL 2.0); su código fuente está en
        <a href="https://github.com/kerkia/Chronoz" target="_blank" rel="noopener">github.com/kerkia/Chronoz</a>. Funciona sin ozimut.com:
        sus enlaces con Ozimut — la lista de tus eventos, la copia de la carrera, la publicación de los resultados, el directo — son opcionales.
        «Ozimut» y «Chronoz» siguen siendo los nombres de su autor: una versión modificada que se distribuya a otros debe llevar otro nombre.</p>
      <p><b>Versión alfa, todavía en construcción.</b> Chronoz nunca se ha usado todavía con estaciones SPORTident o Emit reales, ni con una impresora de tiques, ni con un
        MeOS real, ni en una competición real, y sus enlaces aún no se han probado entre ordenadores reales en la red de una arena. Pruébalo en
        un entrenamiento o junto a tu programa habitual; todavía no le confíes solo una competición.</p>` },
    { id: "install", part: "start", title: "Descargar, instalar, desinstalar", html: `
      <p>Los archivos se descargan desde la página de versiones del proyecto:
        <a href="https://github.com/kerkia/Chronoz/releases/latest" target="_blank" rel="noopener">github.com/kerkia/Chronoz/releases/latest</a>.
        El botón «Descargar la aplicación» de la pestaña «Chrono» de Ozimut (Preparar › Conexiones) lleva a los mismos archivos.</p>
      <table>
        <thead><tr><th>Sistema</th><th>Archivo</th><th>Qué es</th></tr></thead>
        <tbody>
          <tr><td>Windows</td><td><code>Chronoz-Setup.exe</code></td><td>El instalador, recomendado (unos 100 MB). Instala la
            aplicación para tu propia cuenta, sin derechos de administrador, y <b>después se mantiene al día sola</b>.</td></tr>
          <tr><td>Windows</td><td><code>Chronoz-Portable.exe</code></td><td>La versión portátil: un solo programa, no se instala nada.
            Se ejecuta desde donde quieras, por ejemplo desde una memoria USB. Avisa de las versiones nuevas, pero no se actualiza sola.</td></tr>
          <tr><td>macOS</td><td><code>Chronoz.dmg</code></td><td>Una sola imagen de disco para todos los Mac, con chip de Apple o
            Intel: ábrela y arrastra la aplicación a Aplicaciones. Avisa de las versiones nuevas, que se instalan a mano.</td></tr>
          <tr><td>Linux</td><td><code>Chronoz.AppImage</code></td><td>Un solo archivo (64 bits). Hazlo ejecutable — Propiedades ›
            Permisos, o <code>chmod +x Chronoz.AppImage</code> — y ejecútalo. Se mantiene al día solo.</td></tr>
        </tbody>
      </table>
      <p>El botón «Abrir Chronoz» de Ozimut no abre la versión portátil de Windows: usa «Desde Ozimut» en su pantalla de inicio.</p>
      <p><b>Mientras la aplicación no esté firmada</b>, el sistema desconfía de ella en el primer arranque:</p>
      <ul>
        <li><b>Windows</b> muestra «Windows protegió su PC»: elige «Más información» y luego «Ejecutar de todas formas».</li>
        <li><b>macOS</b> se niega primero a abrirla. En las versiones recientes: Ajustes del Sistema › Privacidad y seguridad, y luego
          «Abrir igualmente». En las versiones anteriores: clic derecho en la aplicación, «Abrir», y confirma.</li>
      </ul>
      <h3>Desinstalar</h3>
      <ul>
        <li><b>Windows</b> (instalador): Configuración › Aplicaciones › Chronoz › Desinstalar. <b>Versión portátil</b>: borra el
          archivo.</li>
        <li><b>macOS</b>: mueve la aplicación a la Papelera.</li>
        <li><b>Linux</b>: borra el archivo AppImage.</li>
      </ul>
      <p>Los eventos se quedan en su carpeta (Documentos › «Chronoz», consulta «Dónde están los datos»), y los ajustes en la carpeta
        de ajustes de la aplicación, hasta que los borres a mano.</p>` },
    { id: "first", part: "start", title: "Primer inicio: elegir el evento", html: `
      <p>La aplicación se abre en la pantalla de inicio, que ofrece cuatro caminos hacia un evento:</p>
      <ul>
        <li><b>«Desde Ozimut»</b>: la lista de tus eventos en ozimut.com. La primera vez, «Conectarse a Ozimut»: se abre en tu navegador una
          página de Ozimut con un código de ocho caracteres; inicia sesión si hace falta, comprueba que es el código que muestra la aplicación y
          «Aceptar». La aplicación recibe entonces la lista — los eventos de hace dos semanas a dentro de un año, con el más próximo elegido —;
          elige uno y «Abrir»: se abre con su nombre, su fecha, su lugar y su club, y su carrera se copia en Ozimut en cuanto hay Internet, como en
          la pestaña «Chrono». La aplicación sigue vinculada a tu cuenta de un inicio al siguiente; «Desconectarse» la olvida. La lista necesita
          Internet, el resto no.</li>
        <li><b>«Eventos»</b>: los que este ordenador ya tiene. Un clic lo abre.</li>
        <li><b>«Nuevo evento»</b>: un nombre, una fecha, las reglas del país — Francia, Canadá o reglas de la IOF —, y luego «Crear».</li>
        <li><b>«En la red»</b>: los eventos de los otros ordenadores de la arena, a los que uno se une con su código (ver «Enlazar los ordenadores
          de la arena»).</li>
      </ul>
      <p>Desde la pestaña «Chrono» de un evento en ozimut.com, el botón <b>«Abrir Chronoz»</b> es aún más rápido: abre la aplicación instalada
        directamente en ese evento (ver «La pestaña de Ozimut y la aplicación»).</p>
      <h3>La pantalla de un evento</h3>
      <ul>
        <li><b>Arriba</b>, el nombre del evento, el estado del material y de las conexiones (lectores, impresora, copia en Ozimut, ordenadores
          enlazados) y la hora.</li>
        <li><b>A la izquierda</b>, los nueve puestos: Preparar, Secretaría, Salida, Meta, Seguimiento, Speaker, Juez, Controles, Cerrar
          (<kbd>Alt</kbd>+<kbd>1</kbd> a <kbd>Alt</kbd>+<kbd>9</kbd>). Cada uno tiene su parte en este manual.</li>
        <li><b>Bajo la barra</b>, los botones del puesto abierto. <b>Abajo</b>, los contadores: inscritos, en carrera, tarjetas leídas,
          clasificados, puntos por resolver.</li>
        <li>Una tarjeta leída en cualquier puesto se guarda, se juzga, se anuncia con un pitido (agudo: todo va bien; grave: falta algo) y, si lo
          has pedido, se imprime.</li>
      </ul>
      <h3>En la aplicación</h3>
      <ul>
        <li><b>El aspecto</b>: el inicio tiene una opción «Tema» — los cinco temas de ozimut.com, Día, Claro, Bosque, Sotobosque y Noche;
          Día para pleno sol, Noche para las carreras nocturnas — y una opción «Idioma». Por defecto, el tema sigue el ajuste claro u oscuro
          del sistema (Claro o Sotobosque), y el idioma el del ordenador; los menús de la ventana (Archivo, Ayuda…) siguen siempre
          el idioma del sistema. Cada aparato guarda su propia elección: un teléfono o una pantalla
          puede usar otro tema que el ordenador.</li>
        <li><b>Un portátil</b>: las pantallas de la aplicación están pensadas para el tamaño de un portátil. Los teléfonos y las tabletas
          sirven para las páginas que la aplicación les ofrece (speaker, resultados, juez; consulta «Teléfonos y pantallas»).</li>
        <li><b>La carpeta de los eventos</b> es «Chronoz», en tus Documentos; la aplicación la crea. Archivo › «Abrir la carpeta de
          datos» la muestra.</li>
        <li><b>Un archivo de evento</b> (.chronoz) se abre con doble clic (con la versión instalada), o con Archivo › «Abrir un archivo
          de evento…»: sus operaciones se añaden a ese evento en la aplicación, sin duplicar nada, y el evento se abre.</li>
        <li><b>Una sola aplicación a la vez</b>: arrancarla una segunda vez trae la ventana ya abierta.</li>
        <li><b>El cortafuegos</b>: en el primer arranque, Windows pregunta si deja que Chronoz se comunique en la red. Acéptalo para las
          redes privadas: si no, los otros ordenadores de la arena no la encuentran y los teléfonos no pueden abrirla.</li>
        <li><b>El menú</b>: Archivo (abrir un archivo, abrir la carpeta, salir), Edición, Ver (recargar, zoom, pantalla completa), Ayuda ›
          «Documentación» (<kbd>F1</kbd>), «Buscar actualizaciones…» y «Mantener Chronoz al día» (consulta «Actualizar»), y «Acerca
          de Chronoz», que da la versión, la dirección que hay que abrir desde los teléfonos y los otros ordenadores (con la clave de
          la aplicación), el puerto de las picadas por radio y la carpeta de datos.</li>
      </ul>` },
    { id: "prepare", part: "posts", title: "Preparar", html: `
      <p>El puesto «Preparar» lleva el evento de cero a listo, en nueve pasos. Se hacen en el orden que se quiera; un paso en el que algo impide
        empezar queda marcado.</p>
      <table>
        <thead><tr><th>Paso</th><th>Lo que se hace</th></tr></thead>
        <tbody>
          <tr><td>Evento</td><td>Nombre, fecha, lugar, club; «Tipo de carrera» (Individual, Carrera score, Relevos); «Reglas» (el país);
            «Sistema de cronometraje» (SPORTident o Emit); «Salidas»: a la hora de la lista de salida, en la base de salida (salida libre) o en
            masa; «Primera salida»; «Cierre de meta», tras el cual un corredor queda fuera de control. Un evento que viene de Ozimut llega con su
            nombre, su fecha, su lugar y su club.</td></tr>
          <tr><td>Recorridos</td><td>Importa el archivo del trazador (IOF XML), o «Nuevo recorrido»: su nombre, su longitud, su desnivel y sus
            controles en orden, los números de las bases separados por espacios (31 32 45 100).</td></tr>
          <tr><td>Categorías</td><td>«Nueva categoría», «Una por recorrido» o «Categorías de edad» (las de las reglas elegidas; queda darles un
            recorrido). Cada una tiene su recorrido y, si se quiere, su primera salida, su intervalo, un tiempo máximo, una cuota; «Categoría sin
            clasificación» para una iniciación.</td></tr>
          <tr><td>Inscritos</td><td>«Importar» un archivo, o «Nuevo corredor» uno a uno. El «Archivo federativo» ayuda a inscribir rápido y a
            encontrar los números de tarjeta.</td></tr>
          <tr><td>Equipos</td><td>Solo cuando una categoría se corre en equipo: relevos, parejas, patrullas (ver «Los formatos de carrera»).</td></tr>
          <tr><td>Salidas</td><td>El «Sorteo» de las horas, la comprobación de la lista, la impresión de las listas de salida, la exportación IOF
            XML. No hace falta con salida en la base o en masa.</td></tr>
          <tr><td>Material</td><td>Los lectores de tarjetas, la impresora de tiques y el «Ensayo» (ver «El material»).</td></tr>
          <tr><td>Conexiones</td><td>El nombre del operador, la copia en Ozimut, el directo, los otros ordenadores de la arena y el código del
            evento, el archivo del evento (ver «Varios puestos»).</td></tr>
          <tr><td>Comprobar</td><td>Lo que impide empezar y lo que solo se aconseja, con «Ir» al paso en cuestión; después, «Abrir el puesto
            Meta».</td></tr>
        </tbody>
      </table>
      <ul>
        <li><b>Importar</b> acepta cualquier archivo y dice lo que contiene antes de añadirlo: IOF XML 3.0 (inscritos, lista de salida,
          recorridos, categorías, resultados), una tabla CSV — el archivo de la federación o de OE, reconocido por sus encabezados en francés,
          inglés o alemán —, un archivo de MeOS, un archivo de Chronoz (.chronoz). Lo que ya existe se completa, nunca se duplica: un corredor se
          reconoce por su licencia o, si no, por su nombre y su club.</li>
        <li><b>El archivo federativo</b> (paso «Inscritos», «Cargar el archivo») es el archivo de federados de la federación, guardado en este
          ordenador: en la ficha de un corredor, escribe un nombre o un número de licencia y el resto se rellena. «Completar las tarjetas» da a los
          inscritos sin tarjeta el número que ese archivo les conoce.</li>
        <li><b>El sorteo</b> se hace por recorrido (todos los corredores de un recorrido mezclados) o por categoría, con el intervalo, la
          «Separación entre corredores de un club», «Huecos libres» para las inscripciones tardías y «Conservar las horas ya dadas». El paso
          señala los corredores sin hora, las horas dadas dos veces en un recorrido y los corredores de un mismo club que se siguen.</li>
        <li><b>El ensayo</b> («Material», «Empezar un ensayo») permite probar todos los puestos sin estropear nada: trabaja sobre una copia de la
          carrera, con «Leer una tarjeta ficticia», «Diez tarjetas» y «Una tarjeta desconocida» — algunas con un control que falta o sin llegada,
          para practicar cómo resolverlas. Nada se guarda ni se envía. Sin inscritos, crea una pequeña carrera inventada. «Salir del ensayo»
          vuelve a la carrera real.</li>
      </ul>` },
    { id: "desk", part: "posts", title: "Secretaría", html: `
      <p>El puesto de las inscripciones en el día, las tarjetas y la caja.</p>
      <ul>
        <li><b>Encontrar a un corredor</b> por su nombre, su club, su licencia, su dorsal o su número de tarjeta. Una tarjeta puesta en el lector
          abre la ficha de quien la lleva, o una nueva inscripción con ese número.</li>
        <li><b>La ficha</b> lleva la inscripción tardía («Nuevo corredor»), el tipo de inscripción (federado, licencia de un día, federado de otra
          federación, sin licencia, según las reglas), la «Cuota» y «Pagado», la «Tarjeta alquilada».</li>
        <li><b>Al lado</b>: los inscritos sin tarjeta, «Por cobrar», las «Tarjetas alquiladas fuera», los inscritos sin categoría.</li>
        <li><b>La cinta</b> imprime la lista «Por club» y abre las «Facturas por club» (ver «Listas y cuentas»).</li>
      </ul>
      <p>En un ordenador sin lector, o en una tableta que abre la dirección de un ordenador de la arena, la secretaría funciona también: se
        escribe entonces el número de tarjeta.</p>` },
    { id: "start", part: "posts", title: "Salida", html: `
      <ul>
        <li>La hora, la próxima salida y los corredores <b>minuto a minuto</b>; para cada uno, «Presente» (✓) o ausente (✕).</li>
        <li><b>«Marcar los ausentes»</b> marca a los que no se han señalado y cuya hora pasó hace cinco minutos — solo si se ha señalado a
          alguien.</li>
        <li>La cinta imprime la lista <b>«Minuto a minuto»</b>, para el equipo de salida.</li>
        <li>En unos relevos, la <b>«Salida en masa de los rezagados»</b> también se lanza desde aquí (ver «Los formatos de carrera»).</li>
      </ul>
      <p>La salida va bien en un teléfono o una tableta: abre la dirección de un ordenador de la arena con <code>&amp;role=start</code> (ver
        «Enlazar los ordenadores de la arena»).</p>` },
    { id: "finish", part: "posts", title: "Meta", html: `
      <p>Donde se leen las tarjetas. Conecta el lector (Preparar › Material, o la cinta) y lee.</p>
      <ul>
        <li><b>La última tarjeta</b> se muestra en grande — el corredor, su estado, su tiempo, su puesto, su diferencia, los controles que faltan —
          con «Tique», «Corregir la tarjeta», «Ficha del corredor» y «No es este corredor».</li>
        <li>Debajo, la lista <b>«Por resolver»</b> y las <b>«Últimas tarjetas leídas»</b>.</li>
        <li><b>«Tique automático»</b> imprime el tique en cuanto se lee la tarjeta.</li>
      </ul>
      <h3>La lista «Por resolver»</h3>
      <p>Chronoz nunca decide por ti: lo que necesita a alguien espera en esta lista (un contador rojo lo señala en el puesto), cada línea con su
        botón.</p>
      <table>
        <thead><tr><th>La línea dice</th><th>Qué significa</th><th>Qué hacer</th></tr></thead>
        <tbody>
          <tr><td>Tarjeta n: nadie la lleva</td><td>Una tarjeta leída que ningún inscrito ha declarado.</td><td>«Asignar»: buscar al corredor
            (Chronoz dice a qué recorrido corresponde la tarjeta), «Nuevo corredor» o «Apartar».</td></tr>
          <tr><td>Tarjeta n: la llevan varios corredores</td><td>El mismo número está dado a varios inscritos.</td><td>«Asignar» al corredor
            correcto.</td></tr>
          <tr><td>Sin picada de meta, o de salida</td><td>El corredor no ha picado la base, o la base no ha respondido.</td><td>«Ver la tarjeta»:
            dar la hora a mano.</td></tr>
          <tr><td>Falta un control (números)</td><td>Un control del recorrido no está en la tarjeta: el corredor tiene error de tarjeta.</td>
            <td>«Ver la tarjeta» para añadir la picada si la comprobación del control lo confirma; «Visto» para anotar que se ha comprobado.</td></tr>
          <tr><td>Sigue en carrera después del cierre</td><td>Ha salido, nunca se ha leído.</td><td>«Introducir la llegada»: una llegada o un estado
            a mano.</td></tr>
          <tr><td>n lecturas de tarjeta, cuenta la última</td><td>La tarjeta se ha leído varias veces.</td><td>«Abrir la ficha» si no era lo
            deseado.</td></tr>
          <tr><td>Control: hora incoherente para n corredores</td><td>Puede que la base esté mal ajustada.</td><td>Ver el puesto «Controles».</td></tr>
          <tr><td>Tarjeta alquilada por recuperar, importe por cobrar</td><td>Un recordatorio al paso del corredor.</td><td>«Devuelta»,
            «Pagado».</td></tr>
        </tbody>
      </table>
      <h3>Corregir</h3>
      <ul>
        <li><b>Corregir una tarjeta</b> («Contenido de la tarjeta»): quitar o añadir una picada, cambiar la salida o la llegada, cambiar el
          corredor. El contenido de la tarjeta en sí nunca se modifica: la corrección lo sustituye, queda anotada en el registro del juez, y
          «Volver a la tarjeta» la anula.</li>
        <li><b>Introducir una llegada</b> (cinta, «A mano»): para un corredor cuya tarjeta se ha perdido o no se puede leer, su hora de llegada o
          su tiempo de carrera, y su estado. También queda anotada en el registro.</li>
        <li><b>La ficha del corredor</b>, parte «Arbitraje»: un estado elegido a mano prevalece sobre lo que dice la tarjeta, y una «Corrección
          del tiempo» añade o quita segundos.</li>
      </ul>` },
    { id: "follow", part: "posts", title: "Seguimiento", html: `
      <ul>
        <li>Los resultados en curso <b>«Por categoría»</b> o <b>«Por recorrido»</b>, y <b>«En el bosque»</b>: los corredores que han salido y aún
          no han vuelto, de la salida más antigua a la más reciente.</li>
        <li>Un clic en un corredor muestra sus controles, con tiempos y puestos.</li>
        <li>La cinta imprime los resultados, con o sin tiempos parciales, y <b>«Pantalla»</b> los abre en letra grande para una pantalla de
          anuncios. Tus propias listas, en «Mis listas» (ver «Listas y cuentas»).</li>
      </ul>` },
    { id: "speaker", part: "posts", title: "Speaker", html: `
      <ul>
        <li>Los <b>«Últimos en llegar»</b>, los que van <b>«En cabeza»</b>, y los <b>«Pasos por radio»</b> cuando hay controles de radio que
          envían sus picadas (ver «El material»).</li>
        <li><b>«Pantalla completa»</b> para una pantalla de anuncios; Esc o «Salir de pantalla completa», arriba a la derecha, para volver.</li>
      </ul>
      <p>El teléfono o la tableta del speaker abre la dirección de un ordenador de la arena con <code>&amp;role=speaker</code>.</p>` },
    { id: "referee", part: "posts", title: "Juez", html: `
      <ul>
        <li>El <b>«Registro de cambios»</b>: todo lo que se ha cambiado a mano desde la lectura de las tarjetas, por quién, a qué hora, en qué
          puesto. Allí consta el «Nombre del operador» de cada puesto (Preparar › Conexiones).</li>
        <li>Las <b>«Reclamaciones y decisiones»</b>, y <b>«Descalificar»</b> con su motivo.</li>
        <li><b>«Exportar el registro»</b> para el informe del juez.</li>
      </ul>` },
    { id: "units", part: "posts", title: "Controles", html: `
      <ul>
        <li>Cada base según las tarjetas leídas: cuántos la han picado, cuántos debían y no lo han hecho, su estado («nunca picado: ¿averiado?»,
          «hora incoherente», «falta a menudo»).</li>
        <li><b>«Añadir un control»</b>, y para cada uno sus puntos (carrera score), los <b>«Otros números aceptados»</b> (una base de sustitución)
          y <b>«Control de radio»</b>.</li>
        <li><b>«Paso a mano»</b> anota el paso de un corredor que un controlador comunica por teléfono.</li>
      </ul>` },
    { id: "close", part: "posts", title: "Cerrar", html: `
      <ul>
        <li><b>«Cómo va la carrera»</b>: los corredores que siguen en carrera, los inscritos que no han salido («Marcar como ausentes a los que no
          han salido»), las tarjetas leídas no asignadas a nadie, las tarjetas alquiladas sin devolver, lo que queda por cobrar.</li>
        <li><b>«Antes de enviarlo a la federación»</b>: lo que le faltaría al archivo — corredores sin licencia, sin club o sin categoría, números
          de licencia de forma inesperada, categorías sin recorrido.</li>
        <li><b>Los archivos de resultados</b>: el archivo de la federación — en Francia «Archivo FFCO», un CSV con el formato de OE 2003, los
          resultados por recorrido, el que la federación recibe para su ranking; «IOF XML» 3.0, con los tiempos parciales (WinSplits, Livelox,
          otros programas); «MeOS», el evento para reabrirlo en MeOS; «Página web», los resultados y los tiempos parciales en una página para
          publicar en línea.</li>
        <li><b>«Publicar en Ozimut»</b> envía los resultados a Arena › Resultados, como archivo del organizador: desde la pestaña «Chrono» (hay
          que haber iniciado sesión), para un evento vinculado a una competición del calendario. Sustituyen a los que ya habías subido allí.</li>
        <li><b>«Recordar las tarjetas»</b> anota en este ordenador la tarjeta de cada federado, para las próximas carreras. <b>«Guardar el
          archivo»</b> conserva toda la carrera en un archivo .chronoz, para archivarla.</li>
        <li>Las <b>«Facturas por club»</b> se abren también aquí (ver «Listas y cuentas»).</li>
        <li><b>Unos relevos</b> todavía no se publican en «Resultados», y sus archivos contienen los resultados posta a posta: aún no hay archivo
          de resultados por equipo. La clasificación de los equipos está en pantalla y en las listas impresas.</li>
      </ul>` },
    { id: "formats", part: "more", title: "Los formatos de carrera", html: `
      <ul>
        <li><b>Individual</b>: el caso sencillo, una categoría, un recorrido. Una categoría puede tener «Variantes» (sus nombres separados por
          «/»): la variante corrida se reconoce al leer la tarjeta.</li>
        <li><b>Carrera score</b>: el tipo «Carrera score», un recorrido marcado «Recorrido score» (los controles se hacen en cualquier orden), el
          «Tiempo límite» y la «Penalización por minuto empezado» en «Evento», los puntos de cada control en «Controles» (vacío: un punto).</li>
        <li><b>Relevos</b>: el tipo «Relevos»; en cada categoría, los «Recorridos de las postas» — una posta por «;», sus variantes separadas por
          «/» (A1/A2; B; C1/C2). El paso «Equipos» crea los equipos («Nuevo equipo»: su nombre, su club, su categoría, su dorsal, el corredor de
          cada posta; escribe un nombre, se proponen los inscritos sin equipo) o los importa; «Numerar» da los dorsales, categoría tras categoría
          («Primer dorsal», «Bloque por categoría»: 100 para 1, 101, 201…). <b>«Salida en masa de los rezagados»</b> (paso «Equipos» y puesto
          Salida): a la hora elegida, a partir de la posta indicada, los corredores cuyo compañero no ha llegado salen juntos; su tiempo corre
          desde esa hora, y su equipo se clasifica detrás de los que no se han relanzado. «Anular la salida en masa» lo deshace.</li>
        <li><b>Parejas y patrullas</b>: en la categoría, «Equipos de» (2 para parejas) y «Corredores contados» — el tiempo del equipo es el de ese
          corredor en meta; vacío, cuentan todos y el tiempo es el del último.</li>
        <li><b>Sprint eliminatorio</b> (paso «Salidas», «Mangas eliminatorias»): a partir de la clasificación de una calificación, Chronoz reparte
          a los corredores en mangas «en serpiente», para mangas de igual nivel; cada manga es una categoría aparte, con salida en masa («Número
          de mangas», «Corredores por manga», «Salida de la primera manga», «Minutos entre dos mangas»). La ronda siguiente toma los
          «Clasificados por manga» y, si se quiere, «Repescados por tiempo», los más rápidos de los no clasificados. Cada uno conserva su tarjeta:
          su próxima lectura va a su manga. Una ronda en la que ya se han leído tarjetas no se puede rehacer. El «Cuadro de mangas» imprime cada
          ronda y luego la clasificación final.</li>
        <li><b>Varios días</b> (paso «Salidas» y puesto Cerrar): añade las etapas ya corridas, desde un archivo de resultados (IOF XML, OE, MeOS o
          Chronoz) o desde otro evento de este ordenador. La clasificación general suma los tiempos, o cuenta puntos (1000 al vencedor de cada
          etapa), sobre todas las etapas o solo las mejores («Etapas contadas»). Los corredores se reconocen por su licencia o, si no, por su
          nombre y su club. <b>«Salida a la caza»</b>, para el último día: el líder de la general por tiempo sale a la hora indicada, los demás con
          su retraso; más allá del «Retraso máximo», y para quienes les falta una etapa, salida a continuación a intervalo fijo.</li>
      </ul>` },
    { id: "lists", part: "more", title: "Listas y cuentas", html: `
      <ul>
        <li><b>Las listas preparadas</b>: la lista de salida por categoría, por recorrido, minuto a minuto (para el equipo de salida) y por club;
          los resultados, con o sin tiempos parciales; el tique de cada corredor.</li>
        <li><b>«Componer una lista»</b> (paso «Salidas», grupo «Imprimir»): tus propias listas de resultados, de salida o de inscritos — la
          agrupación (categoría, recorrido, club), las columnas y su orden, la ordenación, las categorías y los estados incluidos, solo los
          primeros de cada grupo (3 para los podios), los tiempos parciales, una página por grupo, el tamaño del texto, la orientación, líneas
          encima y debajo. La vista previa muestra la lista tal como se imprimirá; se imprime, se exporta como «Archivo CSV» o se abre en una
          «Pantalla». Una vez guardada (<kbd>Ctrl</kbd>+<kbd>S</kbd>), se conserva con el evento y aparece en «Mis listas» en los puestos
          Seguimiento y Cerrar.</li>
        <li><b>«Facturas por club»</b> (puestos Secretaría y Cerrar): lo que debe cada club, cuotas de inscripción y tarjetas alquiladas. Se ajusta
          el «Precio de una tarjeta alquilada», el título, un «Prefijo de numeración», el encabezado del organizador y el pie de página (datos
          bancarios, plazo de pago); se marca un club como pagado; se imprime un club, todas las facturas o solo los clubes que deben algo; dos
          exportaciones CSV, resumen y detalle.</li>
      </ul>` },
    { id: "kit", part: "more", title: "El material", html: `
      <h3>Los lectores de tarjetas</h3>
      <ul>
        <li><b>SPORTident</b>: conecta la estación maestra por USB y luego Preparar › Material › «SPORTident» (o la cinta del puesto Meta). En un
          navegador hace falta Chrome o Edge en un ordenador — no Firefox ni Safari, ni un teléfono —; el navegador te pide que elijas su puerto y
          lo recuerda. La aplicación elige el puerto ella misma: si solo hay un puerto serie, ese; si hay varios, el de la estación SPORTident; si
          quedan varios, pregunta «¿Cuál es el del lector?». Están previstas las tarjetas SI5 a SI11, SIAC y pCard.</li>
        <li><b>«Poner en hora»</b> ajusta el lector a la hora del ordenador: comprueba antes la hora del ordenador.</li>
        <li><b>Emit</b>: elige Emit como «Sistema de cronometraje» y luego «Emit» para un lector 250 o un MTR4. De un eScan o un eScan2 («Emit
          eScan»), Chronoz solo recibe su estado y los pasos de emiTag, no el contenido de las tarjetas: Emit no publica su formato. Una carrera
          con tarjetas Emit no se lee, pues, con un eScan; hace falta un 250 o un MTR4. Las demás bases de Emit (ECU, ETS) no están
          admitidas.</li>
      </ul>
      <h3>La impresora de tiques</h3>
      <p>«Imprimir en»: una impresora de tiques por puerto serie, USB o Bluetooth (los modelos corrientes, Epson y compatibles, reciben el tique
        directamente: elige su puerto y su velocidad), la impresora del sistema con su ventana de impresión, y, en la aplicación, la impresora
        elegida sin ventana.</p>
      
      <p>En Preparar › Material › «Impresora de tiques», la aplicación añade una opción a «Imprimir en»: «La impresora elegida, sin
        ventana (aplicación)».</p>
      <ul>
        <li>«Impresora» lista las impresoras instaladas en el ordenador; la predeterminada lleva una estrella. Por tanto, la impresora
          de tiques tiene que estar antes instalada en el sistema, con su controlador.</li>
        <li>«Papel»: 58 mm u 80 mm. «Tique de prueba» lo comprueba todo.</li>
        <li>«Imprimir el tique en cuanto se lee una tarjeta» (o «Tique automático», en el puesto Meta) imprime sin preguntar nada.</li>
      </ul>
      <p>Las listas (resultados, listas de salida, facturas) pasan por la ventana de impresión del sistema. Los archivos exportados
        preguntan dónde guardarse: la carpeta de los eventos la primera vez, después la última carpeta usada.</p>
      <h3>Los picados por radio</h3>
      <p>Marca «Control de radio» en la base (puesto «Controles»). Los pasos llegan por la aplicación o se anotan con «Paso a mano»; el Speaker
        los muestra («Pasos por radio»).</p>
      
      <p>La aplicación escucha en el <b>puerto TCP 10000</b> las picadas que los repetidores de radio envían por el protocolo SIRAP.
        Ajusta el repetidor, o su programa, para que envíe a la dirección de este ordenador, puerto 10000.</p>
      <ul>
        <li>Las picadas van al <b>evento abierto en último lugar</b> en la aplicación.</li>
        <li>Aparecen en el puesto Speaker («Pasos por radio»). Marca «Control de radio» en la base, en el puesto «Controles».</li>
        <li>Una misma picada retransmitida dos veces cuenta una sola vez. Una tarjeta entera enviada por un repetidor se toma como una
          tarjeta leída.</li>
        <li>Si el puerto 10000 está ocupado por otro programa de cronometraje, la aplicación arranca sin la radio, y «Acerca de» lo
          dice. Cierra el otro programa y reinicia la aplicación.</li>
      </ul>` },
    { id: "links", part: "more", title: "Varios puestos", html: `
      <p>Un puesto solo, sin Internet, lo guarda todo él mismo. En cuanto hay varios, o para no depender de un solo ordenador, Preparar ›
        Conexiones ofrece tres medios, que se pueden combinar; «Comprobar» avisa mientras la carrera solo se guarde en este ordenador.</p>
      <ul>
        <li><b>La copia en Ozimut</b>: en cuanto hay Internet, cada operación se copia en Ozimut; otro ordenador que abra el mismo evento retoma
          la carrera, y no se pierde nada si este se avería. Está en marcha para un evento abierto en la pestaña «Chrono», desde «Desde Ozimut» o
          con «Abrir Chronoz». En la pestaña, «Dar acceso a los demás puestos» crea una clave que viaja con la carrera: los puestos sin cuenta (un
          teléfono, una aplicación abierta de otro modo) intercambian entonces también con Ozimut, sin escribir nada.</li>
        <li><b>Los otros ordenadores de la arena</b>: la aplicación los enlaza entre sí sin Internet, con el «Código del evento» que aparece aquí
          (ver «Enlazar los ordenadores de la arena»).</li>
        <li><b>El archivo del evento</b>: «Guardar el archivo» pone toda la carrera en un archivo .chronoz, para llevarlo en una memoria USB;
          «Cargar un archivo» lo añade a la carrera abierta, sin duplicar nada. En Chrome o Edge, «Llevar un registro en una carpeta» escribe
          además cada operación en una carpeta del ordenador (la aplicación lo hace siempre).</li>
      </ul>
      <p><b>El directo</b> se ajusta aquí también: «Emitir los resultados en directo en Ozimut» — los resultados aparecen en Arena › En directo,
        actualizados cada veinte segundos aproximadamente. El <b>«Nombre del operador»</b> se anota con cada cambio, para el registro del
        juez.</p>` },
    { id: "rules", part: "more", title: "Las reglas por país, y los límites", html: `
      <p>Las «Reglas» del evento fijan las categorías de edad, las costumbres del sorteo, los tipos de inscripción (federado, licencia de un día,
        federado de otra federación, sin licencia) y el archivo de la federación.</p>
      <table>
        <thead><tr><th>Reglas</th><th>Categorías de edad</th><th>Sorteo</th><th>Resultados y archivo</th></tr></thead>
        <tbody>
          <tr><td>Francia (FFCO)</td><td>H y D</td><td>Por recorrido, nunca dos corredores de un club seguidos</td><td>Por recorrido; «Archivo FFCO»</td></tr>
          <tr><td>Canadá (Orienteering Canada)</td><td>M y F</td><td>Por categoría, sin regla de club</td><td>Por categoría</td></tr>
          <tr><td>Reglas de la IOF (otros países)</td><td>M y W</td><td>Por categoría, nunca dos corredores de un club seguidos</td><td>Por categoría</td></tr>
        </tbody>
      </table>
      <p>Estas costumbres solo son valores propuestos: el sorteo y el Seguimiento dejan elegir por recorrido o por categoría.</p>
      <p><b>Lo que Chronoz aún no hace, o aún no ha demostrado</b>:</p>
      <ul>
        <li>ninguna prueba con material real (estaciones SPORTident o Emit, impresora de tiques) ni con un MeOS real;</li>
        <li>el contenido de las tarjetas Emit leídas por un eScan o un eScan2;</li>
        <li>un archivo de resultados por equipo para los relevos, y la publicación de unos relevos en «Resultados»;</li>
        <li>la pestaña «Chrono» y la lista «Desde Ozimut» para otros que los administradores de Ozimut.</li>
      </ul>` },
    { id: "hub", part: "app", title: "Enlazar los ordenadores de la arena", html: `
      <p>Todos los ordenadores en los que funciona la aplicación son iguales: no hay ordenador principal ni ordenador central que elegir.
        Cada uno guarda su copia completa de la carrera y su propio registro. Basta con que estén en la misma red local — un punto de acceso
        wifi o un simple router, sin Internet.</p>
      <h3>Cómo se encuentran</h3>
      <p>Cada pocos segundos, cada aplicación anuncia en la red local quién es, su versión y qué eventos tiene (su nombre y su fecha, nunca
        su código). Dos aplicaciones que tienen el mismo evento se enlazan solas y se mantienen al día la una a la otra. Los enlaces pasan por
        cualquiera de los ordenadores: basta con que cada uno alcance al menos a otro. Un ordenador que se va o se reinicia recupera solo, a
        su vuelta, lo que se ha hecho sin él.</p>
      <h3>El código del evento</h3>
      <p>Cada evento tiene un código de seis caracteres, letras y cifras que no se confunden (nunca O, 0, I, L ni 1). Aparece en grande en
        Preparar › Conexiones, tarjeta «Los otros ordenadores de la arena», bajo «Código del evento». Se crea solo con el evento, tanto en la
        aplicación como en la pestaña «Chrono» de Ozimut. Protege el evento: otro ordenador tiene que conocerlo para enlazarse, y nunca se
        anuncia en la red — una aplicación demuestra que lo conoce sin decirlo.</p>
      <h3>Unirse al evento desde otro ordenador</h3>
      <ol>
        <li>Instala la aplicación en ese ordenador y ábrela.</li>
        <li>Su inicio tiene una tarjeta «En la red»: los eventos de los otros ordenadores de la arena, cada uno con el ordenador que lo tiene
          («en PC-Meta»). Haz clic en el evento.</li>
        <li>Escribe su código, en mayúsculas o minúsculas, y luego «Unirse». El evento se abre y se llena en unos instantes. Un código
          erróneo se rechaza: «Ese no es el código de este evento.»</li>
      </ol>
      <p>El código solo se pide una vez: después, este ordenador se enlaza solo, en cada arranque, en cualquier red. No hay nada que repetir
        tras un reinicio.</p>
      <p>En Preparar › Conexiones, la tarjeta «Los otros ordenadores de la arena» da el código, los ordenadores enlazados («2 otros ordenadores
        enlazados: PC-Meta, PC-Secretaría», o «Ningún otro ordenador comparte aún este evento…») y las otras aplicaciones vistas en la red.
        La barra superior lo resume: «1 otro ordenador enlazado», «Ningún otro ordenador».</p>
      <h3>La misma versión en todas partes</h3>
      <p>Los ordenadores de un mismo equipo deben tener la misma versión de la aplicación. Cuando ordenadores enlazados, o vistos en la red,
        tienen otra versión, Preparar › Conexiones lo dice («Versiones distintas: … (este ordenador: …). Actualiza todos los ordenadores
        antes de la carrera.») y el indicador de los enlaces, en la barra superior, se vuelve naranja. No cronometres una carrera con
        versiones mezcladas: actualiza los ordenadores antes (consulta «Actualizar»).</p>
      <h3>¿No aparece un ordenador?</h3>
      <p>Algunas redes (wifi pública, red de un colegio) impiden que los ordenadores se encuentren. En Preparar › Conexiones, abre «¿No aparece
        un ordenador?», indica la dirección y la clave de la aplicación del otro ordenador y luego «Conectar». Su menú Ayuda › «Acerca de
        Chronoz» da una dirección del tipo <code>http://192.168.1.20:8377/?k=…</code>: la dirección es <code>192.168.1.20:8377</code>,
        la clave lo que sigue a <code>?k=</code>. Este enlace también se conserva de un arranque al siguiente.</p>
      <h3>Teléfonos y pantallas</h3>
      <p>Un teléfono, una tableta o una pantalla (speaker, resultados, juez, lista de salida) no tiene nada que instalar: su navegador abre la
        dirección de cualquier ordenador en el que funcione la aplicación. Preparar › Conexiones la da («Teléfonos y pantallas sin la
        aplicación (locutor, resultados, árbitro): abre <code>http://192.168.1.20:8377/?k=…</code>»), y Ayuda › «Acerca de Chronoz»
        también. Lo que sigue a <code>?k=</code> es la <b>clave</b> de esa aplicación; sin ella, la página la pide en un campo marcado con una
        llave. Elige el evento en la lista: este puesto ve la carrera en unos instantes y escribe en ella como los demás. Un puesto que pierde
        la red sigue solo y se vuelve a enlazar por sí mismo cuando vuelve; no se pierde nada.</p>
      <h3>Un puesto, un papel</h3>
      <p>Añade <code>&amp;role=</code> a la dirección para que un puesto solo muestre lo que le concierne, por ejemplo
        <code>http://192.168.1.20:8377/?k=…&amp;role=start</code>:</p>
      <table>
        <thead><tr><th>Papel</th><th>Puestos mostrados</th></tr></thead>
        <tbody>
          <tr><td><code>desk</code></td><td>Secretaría</td></tr>
          <tr><td><code>start</code></td><td>Salida</td></tr>
          <tr><td><code>finish</code></td><td>Meta y Seguimiento</td></tr>
          <tr><td><code>speaker</code></td><td>Speaker y Seguimiento</td></tr>
          <tr><td><code>referee</code></td><td>Juez y Seguimiento</td></tr>
          <tr><td>(sin papel)</td><td>Todos los puestos</td></tr>
        </tbody>
      </table>
      <p>Con el evento abierto, la dirección del navegador lo nombra (<code>&amp;ev=…</code>): guárdala en favoritos, vuelve a abrir
        directamente ese evento, con ese papel.</p>
      <h3>Los lectores de tarjetas y las impresoras de tiques</h3>
      <p>Un navegador solo deja que una página hable con un lector de tarjetas, o con una impresora de tiques en puerto serie, si la
        página viene de un sitio seguro o del propio ordenador. Por eso, una página abierta en la dirección de otro ordenador no puede leer
        tarjetas: sirve para la salida, el seguimiento, el speaker, el juez, la secretaría sin lector. <b>Cada ordenador que lee tarjetas o
        imprime tiques tiene la aplicación</b>, enlazada con los demás como se explica más arriba.</p>
      <h3>Lo que recomendamos</h3>
      <ul>
        <li><b>Uno o dos días antes de la carrera</b>, en casa y con Internet: abre la aplicación en cada uno de los ordenadores, para que
          todos tengan la misma versión, y abre allí el evento con «Desde Ozimut».</li>
        <li><b>Sin Internet en la arena</b>: instala la aplicación en cada ordenador que lea tarjetas o imprima tiques; crea (o importa) el
          evento en uno de ellos; en cada uno de los demás, inicio › «En la red» › el evento › su código. Los teléfonos y las pantallas abren
          la dirección que da Preparar › Conexiones.</li>
        <li><b>Con Internet</b>: la pestaña «Chrono» de Ozimut en todas partes, o la aplicación, que añade la impresión silenciosa de los
          tiques — directamente en la impresora elegida, sin ventana de impresión — y una copia de la carrera en el disco del ordenador.</li>
      </ul>
      <p><b>Todavía sin probar en una arena real.</b> Los enlaces solo se han probado entre varias aplicaciones de un mismo ordenador, nunca
        todavía entre portátiles reales en la red de una arena. Algunas redes bloquean los anuncios: entonces sirve «¿No aparece un
        ordenador?».</p>` },
    { id: "tab", part: "app", title: "La pestaña de Ozimut y la aplicación", html: `
      <p>La pestaña «Chrono» de un evento en ozimut.com sirve para preparar en casa, y para cronometrar en una arena que tiene Internet: los
        puestos abiertos en la pestaña se mantienen al día por la copia en Ozimut.</p>
      <h3>«Abrir Chronoz»</h3>
      <p>En un ordenador donde la aplicación está instalada (con <code>Chronoz-Setup.exe</code> en Windows, en un Mac, o el AppImage en Linux una
        vez iniciado una primera vez), el botón «Abrir Chronoz» de la pestaña abre la aplicación <b>directamente en ese evento</b>: su nombre, su
        fecha, su lugar y su club, y la clave de su copia en Ozimut. La aplicación recupera primero lo que la pestaña ya ha preparado, y luego todo
        se mantiene al día en ambos sentidos. El navegador puede preguntar si abre «Chronoz»: acepta, y marca permitirlo siempre para ozimut.com.
        Si no se abre nada, la pestaña lo dice: instala la aplicación, o actualízala (versión 0.4 o posterior). La versión portátil de Windows no
        se abre con este botón: usa «Desde Ozimut» en su pantalla de inicio.</p>
      <h3>Enlazar la pestaña con la aplicación en marcha</h3>
      <p>En un ordenador donde la aplicación está en marcha, la pestaña también puede enlazarse con ella: Preparar › Conexiones › «Buscar la
        aplicación en este ordenador» (Chrome o Edge). La barra superior muestra entonces «Aplicación» y luego el número de otros ordenadores
        enlazados. Desde ese momento, el evento de la pestaña está también en la aplicación, con su registro en la carpeta, y los otros
        ordenadores de la arena pueden unirse a él con su código.</p>
      <p><b>La pestaña solo se enlaza con la aplicación de su propio ordenador</b>, nunca con la de otro: una página segura (https) no tiene
        derecho a hablar con una página local no segura (http). Si la pestaña responde «No se ha encontrado la aplicación Chronoz en este
        ordenador.»: comprueba que está en marcha y, si el navegador pide permiso para acceder a los dispositivos de la red local, concédelo.</p>` },
    { id: "data", part: "app", title: "Dónde están los datos", html: `
      <ul>
        <li><b>Los eventos</b>: en Documentos › «Chronoz», un registro por evento, <code>&lt;evento&gt;.chronoz.jsonl</code>. Cada
          operación se añade y se escribe en el disco en el momento en que ocurre; el archivo nunca se reescribe. Se vuelve a leer al
          reabrir el evento (una última línea cortada por un corte de corriente se ignora). Cada ordenador de la arena tiene el suyo,
          completo.</li>
        <li><b>El archivo <code>hub.json</code></b>, al lado, recuerda la identidad de este ordenador en la red, el último evento abierto, los
          códigos escritos para unirse a un evento y las direcciones añadidas a mano («¿No aparece un ordenador?»).</li>
        <li><b>Hacer una copia de seguridad</b> es copiar esa carpeta. Un registro se abre en otro ordenador con Archivo › «Abrir un
          archivo de evento…».</li>
        <li><b>Los ajustes</b>: <code>settings.json</code>, en la carpeta de ajustes de la aplicación — <code>%APPDATA%\\Chronoz</code>
          en Windows, <code>~/Library/Application Support/Chronoz</code> en macOS, <code>~/.config/Chronoz</code> en Linux: la
          clave de la aplicación (la que piden los teléfonos y los enlaces añadidos a mano), la última carpeta de guardado y, si la has
          desmarcado, la opción «Mantener Chronoz al día» y, una vez vinculada la
          aplicación a Ozimut, la clave de este ordenador en tu cuenta y tu nombre. Una línea <code>"folder"</code>, añadida a mano con la aplicación cerrada,
          pone los eventos en otra carpeta.</li>
        <li>El registro contiene nombres, clubes, números de licencia y de tarjeta, y el código del evento: guarda esa carpeta como guardas
          tus archivos de resultados.</li>
      </ul>
      <h3>Lo que sale del ordenador</h3>
      <p>Todo se queda en el ordenador, y en los ordenadores de la arena que enlaces. En la red local, la aplicación anuncia el nombre del
        ordenador, su versión, y el nombre y la fecha de sus eventos; solo intercambia una carrera con los ordenadores que conocen su código,
        o su clave. En Internet solo hace dos cosas: preguntar a GitHub si existe una versión nueva (consulta «Actualizar»; no se envía nada
        sobre el ordenador, sobre ti ni sobre tus eventos), y lo que tú le pidas con ozimut.com — un evento solo intercambia con Ozimut si la
        copia se ha preparado desde la pestaña de Ozimut («Dar acceso a los demás puestos»), con «Desde Ozimut» o «Abrir Chronoz», y la lista de tus eventos una vez
        vinculada la aplicación a tu cuenta. «Desconectarse», en la pantalla de inicio, quita de tu cuenta la clave de este ordenador.</p>` },
    { id: "update", part: "app", title: "Actualizar", html: `
      <p>Al arrancar, y después cada seis horas, la aplicación pregunta a GitHub si existe una versión más reciente. No se envía nada sobre
        el ordenador, sobre ti ni sobre tus eventos; sin Internet, no pasa nada. Lo que sigue depende de cómo se instaló la aplicación:</p>
      <ul>
        <li><b>Windows, instalada con <code>Chronoz-Setup.exe</code>, y Linux (AppImage)</b>: la versión nueva se descarga en segundo
          plano. En cuanto está descargada, una ventana ofrece <b>«Reiniciar ahora»</b> para instalarla enseguida, o «Más tarde»: entonces se
          instala <b>al cerrar la aplicación</b>, y mientras tanto «Actualización x lista», en la barra superior de un evento, y Ayuda ›
          «Reiniciar e instalar la versión x» la siguen ofreciendo. Reiniciar enseguida nunca es obligatorio; no lo hagas mientras se leen
          tarjetas, porque la aplicación se cierra un minuto.</li>
        <li><b>macOS y la versión portátil de Windows</b>: la aplicación solo avisa de que existe una versión nueva — una vez con una ventana que ofrece la página de descarga, luego con «Versión x disponible»,
          y Ayuda › «Descargar la versión x…», que abre la página de descarga. Descárgala e instálala a mano, como la primera vez (consulta
          «Descargar, instalar, desinstalar»).</li>
        <li>Ayuda › «Buscar actualizaciones…» comprueba enseguida y da la respuesta. Ayuda › «Mantener Chronoz al día» (marcado por
          defecto) detiene o reanuda las comprobaciones.</li>
        <li><b>La versión</b> en uso está en Ayuda › «Acerca de Chronoz». Los eventos y los ajustes se conservan de una versión a
          otra.</li>
        <li>Un archivo de evento procedente de una versión más reciente se rechaza con un mensaje: actualiza la aplicación para abrirlo.</li>
      </ul>
      <h3>Antes de una carrera</h3>
      <p>Uno o dos días antes, abre la aplicación en casa, con Internet, <b>en cada uno de los ordenadores</b>, y deja que se actualice: así
        todos tendrán la misma versión. En la arena, sin Internet, los ordenadores enlazados en un evento avisan cuando sus versiones son
        distintas (Preparar › Conexiones, y el indicador de los enlaces se vuelve naranja): un equipo no debería cronometrar una carrera con
        versiones mezcladas.</p>
      <p>La aplicación todavía no está firmada: una versión descargada a mano provoca las mismas advertencias de Windows o de macOS que la
        primera vez (consulta «Descargar, instalar, desinstalar»).</p>` },
    { id: "trouble", part: "app", title: "Si algo va mal", html: `
      <table>
        <thead><tr><th>Qué pasa</th><th>Qué hacer</th></tr></thead>
        <tbody>
          <tr><td>«Abrir Chronoz» no abre nada.</td><td>La aplicación no está instalada en este ordenador, es anterior a la versión 0.4 o es la
            versión portátil: instala <code>Chronoz-Setup.exe</code> (o actualízala), iníciala una vez y vuelve a intentarlo. Si no, abre el
            evento con «Desde Ozimut».</td></tr>
          <tr><td>«Desde Ozimut»: «Ozimut no responde».</td><td>El ordenador no tiene Internet, o ozimut.com no responde. El resto de la aplicación
            funciona sin ello: crea o abre el evento a mano.</td></tr>
          <tr><td>«Desde Ozimut»: la conexión no se aceptó a tiempo.</td><td>El código solo vale diez minutos: «Conectarse a Ozimut» otra vez, y
            acepta en la página que se abre, con la cuenta correcta.</td></tr>
          <tr><td>«Chronoz no puede arrancar»: los puertos 8377 a 8387 están todos ocupados.</td><td>La aplicación toma el puerto
            8377 o, si está ocupado, el primero libre hasta el 8387. Cierra el programa que los ocupa. Si el puerto no es el 8377, la
            dirección que hay que dar a los teléfonos cambia: Preparar › Conexiones y «Acerca de» dan la correcta.</td></tr>
          <tr><td>«No se puede usar la carpeta de datos».</td><td>No se puede escribir en la carpeta «Chronoz» de Documentos (carpeta
            protegida o en plena sincronización): libérala, o indica otra carpeta en <code>settings.json</code>.</td></tr>
          <tr><td>Otro ordenador no aparece en «En la red», la barra dice «Ningún otro ordenador», o «El otro ordenador no
            responde.»</td><td>Comprueba que está encendido, que la aplicación funciona en él y que está en la misma red. En el primer
            arranque, Windows pide una vez permitir Chronoz en las redes privadas: acéptalo (si no, permítelo en el cortafuegos de
            Windows). Algunas redes wifi aíslan los aparatos entre sí o bloquean los anuncios, como las redes públicas y las de los
            colegios: usa entonces «¿No aparece un ordenador?». Entre los ordenadores tienen que pasar el puerto UDP 8379 (los anuncios) y el
            puerto TCP 8377 (los enlaces y las páginas).</td></tr>
          <tr><td>«Ese no es el código de este evento.»</td><td>Vuelve a escribir el código que aparece en el otro ordenador, en Preparar ›
            Conexiones. Nunca contiene O, 0, I, L ni 1.</td></tr>
          <tr><td>«Versiones distintas: …», o el indicador de los enlaces está en naranja.</td><td>Los ordenadores enlazados no tienen la
            misma versión. Actualízalos todos con Internet antes de la carrera (consulta «Actualizar»); sin Internet en la arena, instala en
            cada uno el mismo archivo, descargado de antemano.</td></tr>
          <tr><td>Ayuda › «Buscar actualizaciones…» responde «No se puede contactar con el servidor de actualizaciones.»</td><td>El ordenador
            no tiene Internet, o GitHub no responde. No hay prisa: la aplicación vuelve a comprobarlo al arrancar y cada seis horas.</td></tr>
          <tr><td>Un teléfono no abre la dirección.</td><td>Comprueba que está en la misma red que el ordenador, que el cortafuegos de este
            deja pasar «Chronoz», que la wifi no aísla los aparatos entre sí, y que la dirección es la de Preparar › Conexiones o la de
            «Acerca de».</td></tr>
          <tr><td>La página pide una clave.</td><td>Escribe lo que sigue a <code>?k=</code> en la dirección que dan Preparar › Conexiones o
            «Acerca de».</td></tr>
          <tr><td>Windows o el antivirus bloquea la aplicación.</td><td>Todavía no está firmada: consulta «Descargar, instalar,
            desinstalar».</td></tr>
          <tr><td>No se ve el lector de tarjetas.</td><td>Comprueba el cable y el controlador USB del lector; cierra cualquier otro
            programa que tenga su puerto (otro programa de cronometraje, la herramienta de configuración de las estaciones, una pestaña
            de Chrono abierta en un navegador); desenchúfalo y vuelve a enchufarlo, y después «Desconectar» y vuelve a conectar el lector
            en Chronoz.</td></tr>
          <tr><td>El tique no sale.</td><td>Imprime un «Tique de prueba»; comprueba la impresora elegida, el papel, y que la impresora
            imprime desde otro programa.</td></tr>
          <tr><td>Las picadas por radio no llegan.</td><td>«Acerca de» dice si el puerto 10000 está ocupado; comprueba la dirección y el
            puerto ajustados en el repetidor, y que el evento correcto se ha abierto en último lugar.</td></tr>
          <tr><td>La ventana se queda vacía o bloqueada.</td><td>Ver › «Recargar». No se pierde nada: la carrera está en el registro.</td></tr>
        </tbody>
      </table>` },
  ],
};
