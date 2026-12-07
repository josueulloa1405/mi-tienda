/* =========================================================
   HUB DE AFILIADOS — app.js (Vanilla JS, sin dependencias)
   Sirve para index.html (catálogo) y producto.html (página puente).
   ========================================================= */

const CONFIG = {
  dataUrl: 'productos.json',

  // Origen por defecto del tráfico si la URL no trae ?src= ni ?utm_source=
  // Tip: en tu bio de TikTok usa  tusitio.com/?src=tiktok  y en Instagram  ?src=instagram
  fuentePorDefecto: 'bio',

  // Parámetros UTM básicos que se añaden a enlaces de plataformas que los aceptan.
  utm: {
    utm_medium: 'linkinbio',
    utm_campaign: 'hub'
  },

  // Amazon y Temu usan su propio código de seguimiento en el enlace.
  // Por seguridad NO modificamos esos enlaces (podría romper tu tag de afiliado).
  plataformasSinModificar: ['amazon', 'temu', 'aliexpress'],

  textos: {
    botonFisico: 'Ver precio en',
    botonDigital: 'Ver detalles',
    ctaOferta: 'Ver oferta oficial ahora'
  }
};

/* ---------------- Utilidades ---------------- */

// Escapa texto para insertarlo de forma segura en HTML.
function esc(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Limpia un valor para usarlo como parámetro de seguimiento (solo letras, números, - y _).
function limpiarParam(valor) {
  return String(valor || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
}

// Guarda/lee en sessionStorage sin romper si el navegador lo bloquea.
function guardarSesion(clave, valor) {
  try { sessionStorage.setItem(clave, valor); } catch (e) { /* sin almacenamiento */ }
}
function leerSesion(clave) {
  try { return sessionStorage.getItem(clave); } catch (e) { return null; }
}

// Detecta de dónde viene el visitante (tiktok, instagram, bio...) y lo recuerda durante la sesión.
function obtenerFuente() {
  const params = new URLSearchParams(window.location.search);
  const desdeUrl = limpiarParam(params.get('src') || params.get('utm_source'));
  if (desdeUrl) {
    guardarSesion('hub_fuente', desdeUrl);
    return desdeUrl;
  }
  return leerSesion('hub_fuente') || CONFIG.fuentePorDefecto;
}

// Construye el enlace final con seguimiento según la plataforma.
function construirEnlace(producto, ubicacion) {
  const original = producto.enlace_afiliado || '#';
  const plataforma = String(producto.plataforma || '').toLowerCase();

  if (CONFIG.plataformasSinModificar.includes(plataforma)) return original;

  let url;
  try {
    url = new URL(original);
  } catch (e) {
    return original; // enlace no válido: se devuelve tal cual
  }

  const fuente = obtenerFuente();

  if (plataforma === 'hotmart') {
    // Hotmart reporta "src" y "sck" en tu panel de ventas.
    url.searchParams.set('src', fuente);
    url.searchParams.set('sck', limpiarParam(`${fuente}-${ubicacion || 'web'}`));
  } else {
    // Otras plataformas (software, SaaS...): UTM estándar
    url.searchParams.set('utm_source', fuente);
    Object.entries(CONFIG.utm).forEach(([k, v]) => url.searchParams.set(k, v));
    url.searchParams.set('utm_content', limpiarParam(`${producto.id}-${ubicacion || 'web'}`));
  }
  return url.toString();
}

// Carga productos.json
async function cargarDatos() {
  const resp = await fetch(CONFIG.dataUrl, { cache: 'no-cache' });
  if (!resp.ok) throw new Error(`No se pudo cargar ${CONFIG.dataUrl} (${resp.status})`);
  const data = await resp.json();
  // Admite tanto { perfil, productos: [] } como un arreglo simple [ ... ]
  if (Array.isArray(data)) return { perfil: null, productos: data };
  return { perfil: data.perfil || null, productos: Array.isArray(data.productos) ? data.productos : [] };
}

function ponerAnio() {
  document.querySelectorAll('#anio').forEach(el => { el.textContent = new Date().getFullYear(); });
}

/* ---------------- HUB / CATÁLOGO ---------------- */

function renderPerfil(perfil) {
  if (!perfil) return;
  const nombre = document.getElementById('perfil-nombre');
  const bio = document.getElementById('perfil-bio');
  const avatar = document.getElementById('perfil-avatar');

  if (perfil.nombre) {
    nombre.textContent = perfil.nombre;
    document.title = `Mis recomendaciones | ${perfil.nombre}`;
  }
  if (perfil.bio) bio.textContent = perfil.bio;

  if (perfil.avatar_url) {
    avatar.innerHTML = `<img src="${esc(perfil.avatar_url)}" alt="${esc(perfil.nombre || 'Avatar')}" class="w-full h-full object-cover" width="96" height="96">`;
  } else if (perfil.iniciales) {
    avatar.textContent = perfil.iniciales;
  }
}

function tarjetaProducto(p, indice) {
  const esDigital = p.tipo === 'digital';
  const fuente = obtenerFuente();

  const href = esDigital
    ? `producto.html?id=${encodeURIComponent(p.id)}&src=${encodeURIComponent(fuente)}`
    : construirEnlace(p, 'hub');

  const atributosEnlace = esDigital
    ? ''
    : 'target="_blank" rel="noopener noreferrer sponsored nofollow"';

  const textoBoton = esDigital
    ? CONFIG.textos.botonDigital
    : `${CONFIG.textos.botonFisico} ${esc(p.plataforma)}`;

  const estiloBoton = esDigital
    ? 'bg-slate-900 hover:bg-slate-800 text-white'
    : 'bg-emerald-600 hover:bg-emerald-700 text-white';

  // Las 2 primeras imágenes cargan rápido; el resto en diferido.
  const carga = indice < 2 ? 'eager' : 'lazy';

  const beneficios = (p.beneficios || []).slice(0, 2).map(b => `
    <li class="flex gap-2"><span class="text-emerald-600" aria-hidden="true">✓</span><span>${esc(b)}</span></li>
  `).join('');

  return `
    <article class="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" data-tipo="${esc(p.tipo)}">
      <div class="relative">
        <img src="${esc(p.imagen_url)}" alt="${esc(p.titulo)}" loading="${carga}" decoding="async"
          width="800" height="600" class="w-full aspect-[4/3] object-cover bg-slate-100">
        ${p.badge ? `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-xs font-semibold shadow">${esc(p.badge)}</span>` : ''}
        <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-medium">${esc(p.plataforma)}</span>
      </div>
      <div class="p-4">
        <h2 class="text-base font-bold leading-snug">${esc(p.titulo)}</h2>
        ${p.subtitulo ? `<p class="mt-1 text-sm text-slate-600 leading-relaxed">${esc(p.subtitulo)}</p>` : ''}
        ${beneficios ? `<ul class="mt-3 space-y-1 text-sm text-slate-700">${beneficios}</ul>` : ''}
        <div class="mt-4 flex items-center justify-between gap-3">
          <span class="text-sm font-semibold text-slate-900">${esc(p.precio_referencia || '')}</span>
          <a href="${esc(href)}" ${atributosEnlace}
            class="shrink-0 inline-flex items-center px-4 py-2.5 rounded-xl text-sm font-semibold transition ${estiloBoton}">
            ${textoBoton} <span class="ml-1" aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </article>
  `;
}

function aplicarFiltro(filtro) {
  const tarjetas = document.querySelectorAll('#lista-productos article');
  let visibles = 0;
  tarjetas.forEach(t => {
    const mostrar = filtro === 'todos' || t.dataset.tipo === filtro;
    t.classList.toggle('hidden', !mostrar);
    if (mostrar) visibles++;
  });
  document.getElementById('lista-vacia').classList.toggle('hidden', visibles > 0);

  document.querySelectorAll('.filtro-btn').forEach(btn => {
    const activo = btn.dataset.filtro === filtro;
    btn.setAttribute('aria-pressed', String(activo));
    btn.classList.toggle('bg-slate-900', activo);
    btn.classList.toggle('text-white', activo);
    btn.classList.toggle('border-slate-900', activo);
    btn.classList.toggle('bg-white', !activo);
    btn.classList.toggle('text-slate-700', !activo);
    btn.classList.toggle('border-slate-200', !activo);
  });
}

async function iniciarHub() {
  const lista = document.getElementById('lista-productos');
  try {
    const { perfil, productos } = await cargarDatos();
    renderPerfil(perfil);
    lista.innerHTML = productos.map(tarjetaProducto).join('');

    document.querySelectorAll('.filtro-btn').forEach(btn => {
      btn.addEventListener('click', () => aplicarFiltro(btn.dataset.filtro));
    });

    // Permite enlazar directo a un filtro: index.html?cat=digital
    const cat = new URLSearchParams(window.location.search).get('cat');
    aplicarFiltro(['digital', 'fisico'].includes(cat) ? cat : 'todos');
  } catch (err) {
    console.error(err);
    lista.innerHTML = `
      <div class="p-6 bg-white rounded-2xl border border-red-100 text-center text-sm text-slate-600">
        No se pudieron cargar los productos. Si abriste el archivo con doble clic, súbelo a GitHub Pages/Vercel
        o usa un servidor local (los navegadores bloquean leer JSON desde file://).
      </div>`;
  }
}

/* ---------------- PÁGINA PUENTE ---------------- */

function itemLista(texto, icono, colorIcono) {
  return `
    <li class="flex gap-3">
      <span class="mt-0.5 shrink-0 w-6 h-6 rounded-full ${colorIcono} flex items-center justify-center text-xs font-bold" aria-hidden="true">${icono}</span>
      <span class="text-base leading-relaxed text-slate-700">${esc(texto)}</span>
    </li>`;
}

function faqItem(faq) {
  return `
    <details class="group py-4">
      <summary class="flex items-center justify-between gap-4 cursor-pointer">
        <span class="font-semibold text-slate-900">${esc(faq.pregunta)}</span>
        <span class="faq-icono shrink-0 text-xl text-slate-400 transition-transform" aria-hidden="true">+</span>
      </summary>
      <p class="mt-3 text-sm leading-relaxed text-slate-600">${esc(faq.respuesta)}</p>
    </details>`;
}

function ponerMeta(nombre, contenido) {
  let tag = document.querySelector(`meta[name="${nombre}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', nombre);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', contenido);
}

async function iniciarProducto() {
  const cargando = document.getElementById('estado-cargando');
  const error = document.getElementById('estado-error');
  const contenido = document.getElementById('contenido');
  const sticky = document.getElementById('sticky-cta');

  const id = new URLSearchParams(window.location.search).get('id');
  obtenerFuente(); // registra ?src= para el seguimiento

  const mostrarError = () => {
    cargando.classList.add('hidden');
    error.classList.remove('hidden');
    document.title = 'Producto no encontrado';
  };

  if (!id) return mostrarError();

  try {
    const { productos } = await cargarDatos();
    const p = productos.find(x => x.id === id);
    if (!p) return mostrarError();

    // SEO básico
    document.title = `${p.titulo} | Reseña y detalles`;
    ponerMeta('description', p.subtitulo || p.problema_que_resuelve || '');

    // Gancho
    document.getElementById('p-badge').textContent = p.badge || '';
    document.getElementById('p-badge').classList.toggle('hidden', !p.badge);
    document.getElementById('p-plataforma').textContent = p.plataforma ? `Disponible en ${p.plataforma}` : '';
    document.getElementById('p-titulo').textContent = p.titulo || '';
    document.getElementById('p-subtitulo').textContent = p.subtitulo || '';
    const img = document.getElementById('p-imagen');
    img.src = p.imagen_url || '';
    img.alt = p.titulo || '';
    document.getElementById('p-precio').textContent = p.precio_referencia
      ? `Precio de referencia: ${p.precio_referencia} (confírmalo en la página oficial)`
      : '';

    // Problema
    document.getElementById('p-problema').textContent = p.problema_que_resuelve || '';

    // Beneficios
    document.getElementById('p-beneficios').innerHTML =
      (p.beneficios || []).map(b => itemLista(b, '✓', 'bg-emerald-100 text-emerald-700')).join('');

    // Para quién es
    const paraQuien = p.para_quien || [];
    document.getElementById('bloque-para-quien').classList.toggle('hidden', paraQuien.length === 0);
    document.getElementById('p-para-quien').innerHTML =
      paraQuien.map(t => itemLista(t, '→', 'bg-slate-100 text-slate-700')).join('');

    // FAQs
    document.getElementById('p-faqs').innerHTML = (p.faqs || []).map(faqItem).join('');

    // CTAs con seguimiento por ubicación (sabrás qué botón convierte más)
    const ctaMedio = document.getElementById('cta-medio');
    const ctaSticky = document.getElementById('cta-sticky');
    ctaMedio.href = construirEnlace(p, 'puente-medio');
    ctaMedio.textContent = CONFIG.textos.ctaOferta;
    ctaSticky.href = construirEnlace(p, 'puente-sticky');
    document.getElementById('sticky-titulo').textContent = p.titulo || '';
    document.getElementById('sticky-precio').textContent = p.precio_referencia || 'Oferta oficial';

    cargando.classList.add('hidden');
    contenido.classList.remove('hidden');
    sticky.classList.remove('hidden');
  } catch (err) {
    console.error(err);
    mostrarError();
  }
}

/* ---------------- Arranque ---------------- */

document.addEventListener('DOMContentLoaded', () => {
  ponerAnio();
  const pagina = document.body.dataset.page;
  if (pagina === 'hub') iniciarHub();
  if (pagina === 'producto') iniciarProducto();
});
