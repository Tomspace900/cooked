/*
 * dc-shim.js — mini moteur de lecture des maquettes « .dc.html » (format Claude Design),
 * pour les ouvrir hors du canvas, dans n'importe quel navigateur.
 *
 * Ce n'est PAS du code de production : il sert uniquement à jouer les maquettes de référence.
 * Format lu : <x-dc> (gabarit avec trous {{chemin}}, <sc-for list as>, <sc-if value>, <helmet>)
 * + <script type="text/x-dc"> qui définit `class Component extends DCLogic` avec renderVals().
 * Rendu via Preact (diffing, donc les animations CSS ne redémarrent pas à chaque image).
 *
 * Paramètres d'URL : ?heure=8h|12h30|19h45|23h|auto  ?vue=…  ?vitesse=…  ?fit=0 (taille réelle)
 */
(function () {
  const { h, render } = window.preact;
  const HOLE = /\{\{([^}]*)\}\}/g;
  const ONLY = /^\{\{([^}]*)\}\}$/;

  function lookup(expr, scope) {
    const e = expr.trim();
    if (e === 'true') return true;
    if (e === 'false') return false;
    if (e === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(e)) return Number(e);
    const parts = e.split('.');
    let v;
    for (let i = scope.length - 1; i >= 0; i--) {
      if (Object.prototype.hasOwnProperty.call(scope[i], parts[0])) { v = scope[i][parts[0]]; break; }
    }
    for (let k = 1; k < parts.length; k++) v = v == null ? undefined : v[parts[k]];
    return v;
  }
  function interp(str, scope) {
    const m = str.match(ONLY);
    if (m) return lookup(m[1], scope);
    return str.replace(HOLE, (_, e) => { const v = lookup(e, scope); return v == null ? '' : String(v); });
  }

  function build(node, scope) {
    if (node.nodeType === 3) {
      const t = node.nodeValue;
      return t.indexOf('{{') < 0 ? t : String(interp(t, scope) ?? '');
    }
    if (node.nodeType !== 1) return null;
    const tag = node.localName;
    const kids = (sc) => Array.prototype.map.call(node.childNodes, (c) => build(c, sc));
    if (tag === 'sc-for') {
      const list = interp(node.getAttribute('list') || '', scope) || [];
      const as = node.getAttribute('as') || 'item';
      return list.map((item, i) => { const f = {}; f[as] = item; f[as + 'Index'] = i; return kids(scope.concat([f])); });
    }
    if (tag === 'sc-if') {
      return interp(node.getAttribute('value') || '', scope) ? kids(scope) : null;
    }
    const props = {};
    Array.prototype.forEach.call(node.attributes, (a) => {
      let name = a.name;
      if (name.indexOf('hint-') === 0) return;
      const val = interp(a.value, scope);
      if (name === 'ref') { if (typeof val === 'function') props.ref = val; return; }
      if (name.slice(0, 2) === 'on') {
        name = name.toLowerCase();
        if (name === 'onchange' && (tag === 'input' || tag === 'textarea')) name = 'oninput';
        if (typeof val === 'function') props[name] = val;
        return;
      }
      props[name] = val == null ? '' : val;
    });
    return h(tag, props, kids(scope));
  }

  class DCLogic {
    constructor(props) { this.props = props; this.state = {}; }
    setState(u) {
      const p = typeof u === 'function' ? u(this.state, this.props) : u;
      if (!p) return;
      this.state = Object.assign({}, this.state, p);
      if (this.__schedule) this.__schedule();
    }
    forceUpdate() { if (this.__schedule) this.__schedule(); }
  }
  window.DCLogic = DCLogic;

  function boot() {
    const xdc = document.querySelector('x-dc');
    const script = document.querySelector('script[type="text/x-dc"]');
    if (!xdc || !script) return;
    const helmet = xdc.querySelector('helmet');
    if (helmet) Array.prototype.slice.call(helmet.childNodes).forEach((n) => document.head.appendChild(n));
    const root = Array.prototype.find.call(xdc.children, (c) => c.localName !== 'helmet');
    xdc.remove();

    let defs = {};
    try { defs = JSON.parse(script.getAttribute('data-props') || '{}'); } catch (e) {}
    const q = new URLSearchParams(location.search);
    const props = {};
    Object.keys(defs).forEach((k) => { if (k[0] !== '$') props[k] = q.has(k) ? q.get(k) : defs[k].default; });
    const preview = defs.$preview || { width: 390, height: 844 };

    const Component = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic);
    const comp = new Component(props);

    document.documentElement.style.cssText = 'height:100%;background:#0b0b0e';
    document.body.style.cssText = 'margin:0;min-height:100%;display:flex;align-items:center;justify-content:center;background:#0b0b0e';
    const frame = document.createElement('div');
    const fit = q.get('fit') !== '0';
    const scaleFit = () => {
      const s = fit ? Math.min(1, (innerHeight - 24) / preview.height, (innerWidth - 24) / preview.width) : 1;
      frame.style.cssText = 'width:' + preview.width + 'px;height:' + preview.height + 'px;flex:none;border-radius:' + (fit ? 40 : 0) + 'px;overflow:hidden;transform:scale(' + s + ');transform-origin:center;box-shadow:' + (fit ? '0 30px 80px rgba(0,0,0,.5)' : 'none');
    };
    scaleFit();
    addEventListener('resize', scaleFit);
    document.body.appendChild(frame);

    let pending = false;
    const draw = () => {
      pending = false;
      try { render(build(root, [comp.renderVals()]), frame); } catch (e) { console.error('[dc-shim] rendu', e); }
    };
    comp.__schedule = () => { if (!pending) { pending = true; requestAnimationFrame(draw); } };
    draw();
    setTimeout(() => { if (comp.componentDidMount) comp.componentDidMount(); }, 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
