(() => {
  'use strict';
  const root = document.getElementById('amp-app');
  const $ = selector => root.querySelector(selector);
  const log = $('#chat');
  const suggestions = $('#suggestions');
  let db = [];
  let ready = false;
  const groups = ['Calendario', 'Inscripciones', 'Horarios', 'Avisos', 'Ubicación', 'Contacto'];
  const stop = new Set('a al de del el la las los un una unos unas que qué como cómo cuando cuándo cual cuál cuales para por en es son se su sus mi mis tu tus hay tiene tienen puedo puede necesito quiero saber sobre escuela escolar estudiantes estudiante hijo hijos ninos niños dia días'.split(' '));
  function norm(value) {
    return String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function tokens(value) {
    return [...new Set(norm(value).split(' ').filter(x => x.length > 2 && !stop.has(x)))];
  }
  function add(text, who = 'bot') {
    const el = document.createElement('div');
    el.className = 'bubble' + (who === 'user' ? ' user' : '');
    el.textContent = text;
    log.append(el);
    log.scrollTop = log.scrollHeight;
  }
  function menu() { suggestions.replaceChildren(); }
  function category(name) {
    menu();
    if (!ready) { add('No se ha cargado la base de preguntas. Comprueba que estás usando un servidor local y que el archivo JSON está disponible.'); return; }
    add('Consultas de ' + name.toLowerCase() + '. Selecciona una pregunta o escribe la tuya.');
    db.filter(x => x.categoria === name).forEach(item => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.pregunta;
      button.addEventListener('click', () => ask(item.pregunta, item));
      suggestions.append(button);
    });
  }
  function safeAnswer(item) {
    const answer = item.respuesta.trim();
    const pendingFields = /\[[^\]]+\]/.test(answer);
    if (item.estado !== 'Validado' || pendingFields) {
      return '📌 Esta respuesta está pendiente de personalización y validación por la institución.\n\nPlantilla de referencia:\n' + answer + '\n\nNo tomes los campos entre corchetes como información confirmada.';
    }
    return answer;
  }
  function find(question) {
    const normalized = norm(question), qt = tokens(question);
    if (!qt.length) return null;
    let best = null, bestScore = 0, second = 0;
    for (const item of db) {
      let score = 0;
      for (const variant of [item.pregunta, ...item.variaciones]) {
        const ns = norm(variant), ts = tokens(variant);
        const overlap = qt.filter(t => ts.includes(t)).length;
        let candidate = (2 * overlap) / (qt.length + ts.length || 1);
        if (normalized === ns) candidate = 1;
        if (normalized.includes(ns) && ns.length > 9) candidate = Math.max(candidate, 0.88);
        score = Math.max(score, candidate);
      }
      if (score > bestScore) { second = bestScore; bestScore = score; best = item; }
      else if (score > second) second = score;
    }
    return bestScore >= 0.64 && (bestScore - second >= 0.08 || bestScore >= 0.9) ? best : null;
  }
  function ask(text, item) {
    const question = text.trim().slice(0, 250);
    if (!question) return;
    add(question, 'user');
    menu();
    if (!ready) { add('⚠️ No se pudieron cargar las preguntas. Abre la aplicación desde un servidor local y comprueba preguntas_amp3r.json.'); return; }
    const hit = item || find(question);
    add(hit ? safeAnswer(hit) : '🤖 No encuentro una respuesta suficientemente fiable para esa consulta. Prueba con una de las seis categorías o contacta con la administración escolar. No compartas datos personales en el chat.');
  }
  $('#topics').addEventListener('click', event => {
    const button = event.target.closest('button[data-category]');
    if (button) category(button.dataset.category);
  });
  $('#form').addEventListener('submit', event => {
    event.preventDefault();
    const input = $('#question');
    const question = input.value.trim();
    if (!question) return;
    input.value = '';
    ask(question);
  });
  $('#home').addEventListener('click', () => { menu(); add('Menú principal: selecciona una categoría o escribe tu consulta.'); });
  $('#clear').addEventListener('click', () => {
    log.replaceChildren(); menu();
    add('👋 ¡Hola! Soy AMP3R EDU, tu asistente escolar digital. Selecciona una opción o escribe tu pregunta.');
  });
  async function loadQuestions() {
    try {
      const response = await fetch('./preguntas_amp3r.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data) || !data.length || !data.every(item =>
        typeof item.id === 'string' && typeof item.categoria === 'string' &&
        groups.includes(item.categoria) && typeof item.pregunta === 'string' &&
        Array.isArray(item.variaciones) && item.variaciones.every(v => typeof v === 'string') &&
        typeof item.respuesta === 'string' && typeof item.estado === 'string')) {
        throw new Error('La estructura del JSON no es válida');
      }
      db = data;
      ready = true;
      add('✅ Base de conocimientos cargada: ' + db.length + ' preguntas disponibles.');
    } catch (error) {
      console.error('AMP3R EDU: error al cargar preguntas_amp3r.json', error);
      add('⚠️ No se pudo cargar preguntas_amp3r.json. Comprueba que el archivo está junto a index.html, que su formato es correcto y que abres la web mediante un servidor local (no con doble clic).');
    }
  }
  add('👋 ¡Hola! Soy AMP3R EDU, tu asistente escolar digital. Selecciona una opción o escribe tu pregunta.');
  loadQuestions();
})();
