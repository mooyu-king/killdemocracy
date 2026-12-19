export function compareCosts(balance, price, extra) {
  const fields = [balance.trim(),price.trim(),extra.trim() || '0'];
  if (fields.some(field => !/^\d{1,9}$/.test(field))) return null;
  const [points, cost, before] = fields.map(Number);
  return { now:points-cost, after:points-before-cost, affordable:before<=points };
}

// Each pair has its own starting value. Movement between the two events
// must not be attributed to a tap.
export function readingDelta(start, end) {
  if (![start, end].every(n => /^[0-9]{1,9}$/.test(n))) return null;
  return Number(end) - Number(start);
}

function setupReadingCheck(form) {
  const es = document.documentElement.lang === 'es';
  const format = new Intl.NumberFormat(es ? 'es-ES' : 'en-US', {signDisplay:'exceptZero'});
  const groups = Array.from(form.querySelectorAll('fieldset'), group => ({
    inputs: Array.from(group.querySelectorAll('input')),
    output: group.querySelector('output'),
  }));
  function update() {
    for (const {inputs, output} of groups) {
      const change = readingDelta(...inputs.map(input => input.value));
      const bad = inputs.some(input => input.value && !input.validity.valid);
      for (const field of inputs) field.setAttribute('aria-invalid', String(!!field.value && !field.validity.valid));
      output.classList.toggle('warning', bad || change < 0);
      if (bad) output.textContent = es ? 'Usa de 1 a 9 cifras sin separadores.' : 'Enter 1–9 digits without separators.';
      else if (change === null) output.textContent = es ? 'Faltan datos' : 'Enter both values';
      else if (change < 0) output.textContent = format.format(change) + (es ? ' · Revisa los gastos' : ' · Check spending');
      else if (!change) output.textContent = es ? '0 · Sin cambio' : '0 · No change';
      else output.textContent = format.format(change) + (es ? ' · Aumento observado' : ' · Observed increase');
    }
  }
  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(update));
  update();
  form.hidden = false;
}

function setupCalculator(form) {
  const es = document.documentElement.lang === 'es';
  const inputs = [...form.querySelectorAll('input')];
  const result = form.querySelector('output');
  const format = new Intl.NumberFormat(es?'es-ES':'en-US');
  function difference(value) {
    if (!value) return es?'Saldo exacto':'Exact balance';
    const n = format.format(Math.abs(value));
    if (value < 0) return es?`Faltan ${n}`:`Short by ${n}`;
    return es?`Sobran ${n}`:`${n} left`;
  }
  function update() {
    const check = compareCosts(...inputs.map(input=>input.value));
    inputs.forEach(input=>input.setAttribute('aria-invalid',String(!input.validity.valid)));
    if (!check) {
      result.textContent = es?'Usa de 1 a 9 dígitos por importe, sin puntos ni comas.':'Use 1 to 9 digits per amount, without dots or commas.';
      return;
    }
    const labels = es?['Sin gasto previo','Con gasto previo']:['Buy directly','Buy another card first'];
    const after = check.affordable ? difference(check.after) : es?'No alcanza para ese gasto':'Cannot afford the first purchase';
    result.replaceChildren(...[difference(check.now),after].map((value,i)=>{
      const row = document.createElement('span');
      const amount = document.createElement('strong');
      amount.textContent = value;
      row.append(labels[i],amount);
      row.classList.toggle('short', (i ? check.after : check.now) < 0);
      return row;
    }));
  }
  form.addEventListener('input', update);
  form.addEventListener('reset', () => requestAnimationFrame(update));
  form.addEventListener('submit', event => event.preventDefault());
  update();
  form.hidden = false;
}

function setupCardBalance(form) {
  const es = document.documentElement.lang === 'es';
  const input = form.elements.balance;
  const output = form.querySelector('output');
  const format = new Intl.NumberFormat(es ? 'es-ES' : 'en-US');
  function update() {
    const result = compareCosts(input.value, '1100', '');
    const valid = input.validity.valid && result !== null;
    input.setAttribute('aria-invalid', String(!valid));
    output.classList.toggle('short', !valid || result.now < 0);
    if (!valid) {
      output.textContent = es ? 'Escribe de 1 a 9 dígitos, sin puntos ni comas.' : 'Use 1 to 9 digits without dots or commas.';
      return;
    }
    const n = format.format(Math.abs(result.now));
    if (result.now === 0) output.textContent = es ? 'Saldo exacto. Quedarían 0 puntos.' : 'Exact balance. You would have 0 left.';
    else if (result.now === -1 && es) output.textContent = 'Te falta 1 punto';
    else if (result.now === 1 && es) output.textContent = 'Te quedaría 1 punto';
    else if (result.now < 0) output.textContent = es ? 'Te faltan ' + n : 'Short by ' + n;
    else output.textContent = es ? 'Te quedarían ' + n : n + ' left after purchase';
  }
  for (const preset of form.querySelectorAll('[data-example]')) {
    preset.addEventListener('click', () => {
      input.value = preset.dataset.example;
      update();
    });
  }
  form.addEventListener('submit', event => event.preventDefault());
  input.addEventListener('input',update);
  form.hidden = false;
  update();
}

function setupTicker(bar) {
  const button = bar.querySelector('button');
  const viewport = bar.querySelector('.updates-window');
  const track = bar.querySelector('.updates-track');
  button.addEventListener('click', () => {
    const paused = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(paused));
    button.title = paused ? button.dataset.resume : button.dataset.pause;
    button.setAttribute('aria-label',button.title);
  });
  button.hidden = false;

  // Bring a keyboard target into view without changing the animation clock.
  function reveal() {
    viewport.scrollLeft = 0;
    const target = viewport.querySelector('a:focus-visible');
    if (!target) {
      track.style.removeProperty('translate');
      return;
    }
    // Read the paused transform independently of any previous focus offset.
    const x = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 + target.offsetLeft;
    const clipped = x < 0 || x + target.offsetWidth > viewport.clientWidth;
    track.style.translate = clipped ? -x + 'px' : '0px';
  }
  const scheduleReveal = () => requestAnimationFrame(reveal);
  viewport.addEventListener('focusin',scheduleReveal);
  viewport.addEventListener('focusout',scheduleReveal);
  window.addEventListener('resize',scheduleReveal);
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('[data-reading-check]').forEach(setupReadingCheck);
  document.querySelectorAll('[data-card-balance]').forEach(setupCardBalance);
  document.querySelectorAll('.updates').forEach(setupTicker);
  document.querySelectorAll('[data-cost-check]').forEach(setupCalculator);
}
