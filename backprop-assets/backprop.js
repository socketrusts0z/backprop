// Keep LaTeX labels in ordinary HTML. WebKit can misplace positioned KaTeX
// descendants when they are rendered inside SVG foreignObject elements.
const diagramSizes = new WeakMap();
const diagramResize = new ResizeObserver(entries => {
  entries.forEach(entry => {
    const stage = entry.target;
    const scale = entry.contentRect.width / diagramSizes.get(stage);
    stage.querySelectorAll('.diagram-label .svg-math').forEach(label => {
      label.style.fontSize = (16 * scale) + 'px';
    });
  });
});

function positionDiagramLabels(root = document) {
  root.querySelectorAll('svg').forEach(svg => {
    const labels = [...svg.querySelectorAll('foreignObject')];
    if (!labels.length) return;
    let stage = svg.parentElement;
    if (!stage.classList.contains('diagram-stage')) {
      stage = document.createElement('div');
      stage.className = 'diagram-stage';
      svg.before(stage);
      stage.append(svg);
      diagramSizes.set(stage, svg.viewBox.baseVal.width);
      diagramResize.observe(stage);
    }
    const view = svg.viewBox.baseVal;
    const scale = stage.getBoundingClientRect().width / view.width;
    labels.forEach(source => {
      const label = document.createElement('div');
      label.className = 'diagram-label ' + (source.getAttribute('class') || '');
      label.style.left = (100 * (source.x.baseVal.value - view.x) / view.width) + '%';
      label.style.top = (100 * (source.y.baseVal.value - view.y) / view.height) + '%';
      label.style.width = (100 * source.width.baseVal.value / view.width) + '%';
      label.style.height = (100 * source.height.baseVal.value / view.height) + '%';
      while (source.firstChild) label.append(source.firstChild);
      label.querySelectorAll('.svg-math').forEach(content => {
        content.style.fontSize = (16 * scale) + 'px';
      });
      stage.append(label);
      source.remove();
    });
  });
}
function math(tex, displayMode = false) {
  return katex.renderToString(tex,{throwOnError:true,displayMode});
}
function number(value, digits=6) { return (Math.abs(value)<1e-10?0:value).toFixed(digits); }
function sigmoid(value) { return 1/(1+Math.exp(-value)); }
function label(x,y,width,height,tex,className='') {
  return '<foreignObject class="'+className+'" x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'"><div xmlns="http://www.w3.org/1999/xhtml" class="svg-math">'+math(tex)+'</div></foreignObject>';
}
function circle(x,y,symbol,value,active=false) {
  const tex = '\\begin{gathered}' + symbol + '\\\\[-.25em]' + number(value, 3) + '\\end{gathered}';
  return '<circle class="neuron '+(active?'active':'')+'" cx="'+x+'" cy="'+y+'" r="30"/>'+
    label(x-28,y-22,56,44,tex,'activation-label');
}
function box(x,y,width,tex) {
  return '<rect class="operation" x="'+(x-width/2)+'" y="'+(y-27)+'" width="'+width+'" height="54" rx="9"/>'+label(x-width/2+4,y-23,width-8,46,tex);
}
function arrow(x1,y1,x2,y2,kind='') {
  return '<path class="wire '+kind+'" d="M'+x1+' '+y1+' L'+x2+' '+y2+'" marker-end="url(#'+(kind==='back'?'back':'tip')+')"/>';
}
function renderDiagram(id,body,width,height,title) {
  const root=document.getElementById(id);
  root.querySelectorAll('.diagram-stage').forEach(stage=>diagramResize.unobserve(stage));
  root.innerHTML='<div class="viewport" tabindex="0"><svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+title+'">'+body+'</svg></div>';
  positionDiagramLabels(root);
}
const networkMap = document.querySelector('#network-map-diagram .network-map-viewport');
const networkDock = document.getElementById('network-map-dock');
const closeNetworkDock = document.getElementById('network-map-close');
const reopenNetworkDock = document.getElementById('network-map-reopen');
const dockDiagram = networkMap.cloneNode(true);
const dockSvg = dockDiagram.querySelector('svg');
for (const item of dockSvg.querySelectorAll('[id]')) item.id += '-dock';
dockSvg.setAttribute('aria-labelledby', 'network-map-title-dock network-map-desc-dock');
networkDock.append(dockDiagram);
let networkDockDismissed = false;

function updateNetworkDock() {
  const pastDiagram = networkMap.getBoundingClientRect().bottom <= 0;
  networkDock.hidden = !pastDiagram || networkDockDismissed;
  reopenNetworkDock.hidden = !pastDiagram || !networkDockDismissed;
}
function dismissNetworkDock() {
  networkDockDismissed = true;
  updateNetworkDock();
  reopenNetworkDock.focus({preventScroll:true});
}
closeNetworkDock.addEventListener('click', dismissNetworkDock);
networkDock.addEventListener('keydown', event => {
  if (event.key === 'Escape') dismissNetworkDock();
});
reopenNetworkDock.addEventListener('click', () => {
  networkDockDismissed = false;
  updateNetworkDock();
  closeNetworkDock.focus({preventScroll:true});
});

positionDiagramLabels();
const progress=document.querySelector('.reading-progress');
function updateProgress(){
  const distance=document.documentElement.scrollHeight-innerHeight;
  const percent=distance>0?Math.round(100*Math.min(1,Math.max(0,scrollY/distance))):100;
  document.getElementById('reading-percent').textContent=percent+'%';
  progress.setAttribute('aria-valuenow',String(percent));
  document.querySelector('.reading-progress-fill').style.width=percent+'%';
  updateNetworkDock();
}
let progressFrame=null;
function scheduleProgress(){
  if(progressFrame===null)progressFrame=requestAnimationFrame(()=>{progressFrame=null;updateProgress();});
}
window.addEventListener('scroll',scheduleProgress,{passive:true});
window.addEventListener('resize',scheduleProgress);
new ResizeObserver(scheduleProgress).observe(document.querySelector('main'));
document.fonts.ready.then(scheduleProgress);
scheduleProgress();

{
  const depthControl = document.getElementById('deep-depth');
  const neuronControl = document.getElementById('deep-neuron');
  const stepButton = document.getElementById('deep-next');
  const input = [1, -0.5];
  const target = [1, 0];
  const parameters = [
    { weights: [[0.5, -0.4], [-0.3, 0.8]], bias: [0.1, 0.2] },
    { weights: [[0.7, -0.2], [0.3, 0.6]], bias: [0, -0.1] },
    { weights: [[0.4, 0.9], [-0.5, 0.3]], bias: [-0.1, 0.2] },
    { weights: [[0.6, -0.7], [0.8, 0.5]], bias: [0.1, -0.2] },
  ];
  let inspectedLayer = Number(depthControl.value);
  let lastTraceDepth = 0;
  const equationNumbers = JSON.parse(document.getElementById('equation-map').textContent);
  const equationId = label => 'eq-lab-' + label.replaceAll('.', '-').toLowerCase();
  const forwardLabel = (layer, unit) => 'F' + layer + '.' + unit;
  const labRef = label => '<a class="equation-reference" href="#' + equationId(label) +
    '">Equation ' + label + '</a>';
  const mainRef = key => '<a class="equation-reference" href="#eq-' + equationNumbers[key] +
    '">Equation ' + equationNumbers[key] + '</a>';
  function labEquation(label, tex) {
    const id = equationId(label);
    return '<div class="numbered-equation" id="' + id + '" tabindex="-1"><div class="equation-body">' +
      math(tex, true) + '</div><a class="equation-number" href="#' + id +
      '" aria-label="Equation ' + label + '">(' + label + ')</a></div>';
  }

  function forward(layers) {
    const activations = [input];
    const sums = [[]];
    for (const {weights, bias} of layers) {
      const previous = activations.at(-1);
      const current = weights.map((row, j) =>
        row.reduce((total, weight, k) => total + weight * previous[k], bias[j]));
      sums.push(current);
      activations.push(current.map(sigmoid));
    }
    const outputCosts = activations.at(-1).map((value, j) => (value - target[j]) ** 2 / 2);
    const loss = outputCosts.reduce((sum, cost) => sum + cost, 0);
    return {activations, sums, outputCosts, loss};
  }

  function backward(layers, activations) {
    const depth = layers.length;
    const deltas = Array(depth + 1);
    for (let layer = depth; layer >= 1; layer -= 1) {
      deltas[layer] = activations[layer].map((value, j) => {
        const incoming = layer === depth
          ? value - target[j]
          : deltas[layer + 1].reduce((sum, delta, i) =>
            sum + layers[layer].weights[i][j] * delta, 0);
        return incoming * value * (1 - value);
      });
    }
    return deltas;
  }

  function renderNetwork(activations, layers, neuron) {
    const xs = activations.map((_, layer) => 68 + 178 * layer);
    const ys = [84, 170];
    const costX = xs.at(-1) + 125;
    let body = '';
    let selectedEdges = '';
    let weightLabels = '';

    for (let layer = 1; layer < activations.length; layer += 1) {
      ys.forEach((fromY, sender) => ys.forEach((toY, receiver) => {
        const fromX = xs[layer - 1] + 32;
        const toX = xs[layer] - 32;
        const incoming = layer === inspectedLayer && receiver === neuron;
        const downstream = layer === inspectedLayer + 1 && sender === neuron;
        if (!incoming && !downstream) {
          body += arrow(fromX, fromY, toX, toY, 'context-wire');
          return;
        }
        selectedEdges += incoming
          ? arrow(fromX, fromY, toX, toY, 'selected-input-wire')
          : arrow(toX, toY, fromX, fromY, 'back');
        const weight = 'w_{' + (receiver + 1) + (sender + 1) + '}^{(' + layer + ')}=' +
          number(layers[layer - 1].weights[receiver][sender], 1);
        weightLabels += label((fromX + toX) / 2 - 55, (fromY + toY) / 2 - 29, 110, 26,
          weight, incoming ? 'incoming-weight' : 'downstream-weight');
      }));
    }
    ys.forEach((y, output) => {
      if (inspectedLayer === layers.length && output === neuron) {
        selectedEdges += arrow(costX - 39, 127, xs.at(-1) + 32, y, 'back');
      } else {
        body += arrow(xs.at(-1) + 32, y, costX - 39, 127, 'context-wire');
      }
    });
    body += selectedEdges;

    activations.forEach((values, layer) => {
      const heading = layer === 0 ? 'Input' : layer === layers.length ? 'Output' : 'Layer ' + layer;
      body += '<text x="' + xs[layer] + '" y="23">' + heading + '</text>';
      values.forEach((value, j) => {
        const symbol = 'a_' + (j + 1) + '^{(' + layer + ')}';
        body += circle(xs[layer], ys[j], symbol, value, layer === inspectedLayer && j === neuron);
      });
    });
    body += box(costX, 127, 76, 'C');
    body += weightLabels;
    const viewport = document.querySelector('#deep-diagram .viewport');
    const sameLayer = Number(viewport?.dataset.layer) === inspectedLayer;
    const width = costX + 55;
    renderDiagram('deep-diagram', body, width, 216,
      'Layer ' + inspectedLayer + ', neuron ' + (neuron + 1) +
      ' is highlighted. Labels show its incoming weights and the next-layer weights used in its delta.');
    const newViewport = document.querySelector('#deep-diagram .viewport');
    const stage = newViewport.querySelector('.diagram-stage');
    stage.style.setProperty('--lab-diagram-min', (width * .85) + 'px');
    newViewport.dataset.layer = inspectedLayer;
    newViewport.scrollLeft = sameLayer
      ? viewport.scrollLeft
      : xs[inspectedLayer] * stage.clientWidth / width - newViewport.clientWidth / 2;
  }

  function renderProvenance(layers, {activations, sums, outputCosts, loss}, deltas) {
    const depth = layers.length;
    if (lastTraceDepth === depth) return;
    lastTraceDepth = depth;

    const equation = (label, lines) => labEquation(label, '\\begin{aligned}' + lines.join('\\\\') + '\\end{aligned}');
    let content = '<p id="lab-forward-data">For layer ' + math('\\ell') + ', neuron ' + math('j') +
      ', compute its weighted sum ' + math('z_j^{(\\ell)}') +
      ' from the preceding activations. Its output ' + math('a_j^{(\\ell)}') +
      ' is the sigmoid of that sum. The calculations use full precision, with rounded values shown below.</p>' +
      labEquation('F0', '\\begin{gathered}a^{(0)}=(1,-0.5)^{\\top},\\qquad y=(1,0)^{\\top}.\\end{gathered}');
    const matrix = rows => '\\begin{bmatrix}' + rows.map(row => row.join('&')).join('\\\\') + '\\end{bmatrix}';
    content += '<h4>Weights and biases</h4><p>In ' + math('W^{(\\ell)}') +
      ', row ' + math('j') + ' contains the weights into neuron ' + math('j') +
      ' in layer ' + math('\\ell') + '. Column ' + math('k') + ' corresponds to activation ' +
      math('a_k^{(\\ell-1)}') + ' from the preceding layer. Entry ' + math('j') + ' of ' +
      math('b^{(\\ell)}') + ' is the bias for that receiving neuron.</p>';
    layers.forEach(({weights, bias}, i) => {
      const layer = i + 1;
      content += labEquation('P' + layer, 'W^{(' + layer + ')}=' + matrix(weights) +
        ',\\quad b^{(' + layer + ')}=' + matrix(bias.map(value => [value])));
    });
    for (let layer = 1; layer <= depth; layer += 1) {
      const {weights, bias} = layers[layer - 1];
      content += '<h4>Forward layer ' + layer + '</h4>';
      for (let j = 0; j < activations[layer].length; j += 1) {
        const unit = j + 1;
        const terms = weights[j].map((weight, k) =>
          '(' + number(weight, 1) + ')(' + number(activations[layer - 1][k], 6) + ')');
        const inputSource = layer === 1
          ? labRef('F0')
          : labRef(forwardLabel(layer - 1, 1)) + ' and ' + labRef(forwardLabel(layer - 1, 2));
        content += '<p class="equation-source">Substitute the inputs from ' + inputSource +
          ' and the weights and biases from ' + labRef('P' + layer) + ' into ' +
          mainRef('parameter-forward') + '.</p>';
        content += equation(forwardLabel(layer, unit), [
          'z_' + unit + '^{(' + layer + ')}&\\approx ' + terms[0],
          '&\\quad +' + terms[1] + '+(' + number(bias[j], 1) + ')',
          '&\\approx ' + number(sums[layer][j], 6) + ',',
          'a_' + unit + '^{(' + layer + ')}&=\\sigma(z_' + unit + '^{(' + layer + ')})',
          '&\\approx ' + number(activations[layer][j], 6) + '.',
        ]);
      }
    }
    const output = activations[depth];
    content += '<h4>Cost from the two outputs</h4><p class="equation-source">Use ' + mainRef('cost') +
      ' with the predictions from ' + labRef(forwardLabel(depth, 1)) + ' and ' +
      labRef(forwardLabel(depth, 2)) + ', and the targets from ' + labRef('F0') + '.</p>' + equation('FC', [
      'C&=\\tfrac12(a_1^{(' + depth + ')}-1)^2',
      '&\\quad+\\tfrac12(a_2^{(' + depth + ')}-0)^2',
      '&\\approx ' + number(outputCosts[0], 6) + '+' + number(outputCosts[1], 6),
      '&\\approx ' + number(loss, 6) + '.',
    ]);
    document.getElementById('deep-provenance').innerHTML = content;
    content = '';
    for (let layer = depth; layer >= 1; layer -= 1) {
      content += equation('B' + layer, deltas[layer].map((delta, j) =>
        '\\delta_' + (j + 1) + '^{(' + layer + ')}&\\approx ' + number(delta, 6)));
    }
    document.getElementById('deep-deltas').innerHTML = content;
  }

  function renderInspection() {
    const depth = Number(depthControl.value);
    const neuron = Number(neuronControl.value);
    const layers = parameters.slice(0, depth);
    const forwardPass = forward(layers);
    const {activations} = forwardPass;
    const deltas = backward(layers, activations);
    renderProvenance(layers, forwardPass, deltas);
    renderNetwork(activations, layers, neuron);

    const layer = inspectedLayer;
    const unit = neuron + 1;
    const value = activations[layer][neuron];
    const slope = value * (1 - value);
    const delta = deltas[layer][neuron];
    const activationSymbol = 'a_' + unit + '^{(' + layer + ')}';
    const deltaSymbol = '\\delta_' + unit + '^{(' + layer + ')}';
    const sigmoidSlope = '\\sigma\'(z_' + unit + '^{(' + layer + ')})';
    const activationSlope = '\\frac{\\partial C}{\\partial ' + activationSymbol + '}';
    const tagged = (value, symbol) => '\\underbrace{' + value + '}_{' + symbol + '}';
    const boxedResult = (steps, symbol, result) => '\\begin{gathered}\\begin{aligned}' +
      steps + '\\end{aligned}\\\\[.55em]\\boxed{' + symbol + '\\approx ' +
      number(result, 6) + '}\\end{gathered}';
    const roundedActivation = number(value, 6);
    const heading = layer === depth ? 'Output layer' : 'Hidden layer ' + layer;
    document.getElementById('deep-selection').innerHTML = heading + ', neuron ' + unit +
      ' · Delta ' + math('\\delta_{' + unit + '}^{(' + layer + ')}\\approx ' + number(delta, 6));
    let explanation = '<p><strong>' + heading + ', neuron ' + unit + '.</strong> ';

    if (layer === depth) {
      explanation += 'Use the prediction in ' + labRef(forwardLabel(layer, unit)) +
        ', the target in ' + labRef('F0') + ', and the sigmoid slope ' + math('\\sigma\'(z)=a(1-a)') +
        ' in the output delta from ' + mainRef('output-delta-formula') + '.</p>';
      const targetSymbol = 'y_' + unit;
      explanation += labEquation('L3', boxedResult(deltaSymbol + '&=(' + activationSymbol + '-' +
        targetSymbol + ')' + sigmoidSlope + '\\\\' +
        '&\\approx \\bigl(' + tagged(roundedActivation, activationSymbol) + '-' +
        tagged(target[neuron], targetSymbol) + '\\bigr)\\\\' +
        '&\\quad\\times ' + tagged('[' + roundedActivation + '(1-' + roundedActivation + ')]', sigmoidSlope),
        deltaSymbol, delta));
    } else {
      const nextWeights = layers[layer].weights;
      const factors = deltas[layer + 1].map((incoming, i) => {
        const nextUnit = i + 1;
        const nextLayer = layer + 1;
        return tagged('(' + number(nextWeights[i][neuron], 1) + ')', 'w_{' + nextUnit + unit + '}^{(' + nextLayer + ')}') +
          tagged('(' + number(incoming, 6) + ')', '\\delta_' + nextUnit + '^{(' + nextLayer + ')}');
      });
      explanation += 'Use the weights in ' + labRef('P' + (layer + 1)) + ' and the deltas in ' + labRef('B' + (layer + 1)) + ' in ' + mainRef('hidden-activation-gradient') +
        '. Evaluate the sigmoid slope ' + math('\\sigma\'(z)=a(1-a)') + ' at the activation in ' +
        labRef(forwardLabel(layer, unit)) + '.</p>';
      const activationGradient = deltas[layer + 1].reduce((sum, nextDelta, i) =>
        sum + nextWeights[i][neuron] * nextDelta, 0);
      explanation += labEquation('L1', '\\begin{aligned}\\frac{\\partial C}{\\partial a_' +
        unit + '^{(' + layer + ')}}&\\approx ' + factors[0] + '\\\\&\\quad +' + factors[1] +
        '\\\\&\\approx ' + number(activationGradient, 6) + '.\\end{aligned}');
      explanation += labEquation('L2', '\\begin{aligned}' + sigmoidSlope + '&=' + activationSymbol + '(1-' +
        activationSymbol + ')\\\\&\\approx ' + tagged(roundedActivation, activationSymbol) +
        '(1-' + roundedActivation + ')\\\\&\\approx ' + number(slope, 6) + '.\\end{aligned}');
      explanation += '<p>Substitute ' + labRef('L1') + ' and ' + labRef('L2') +
        ' into ' + mainRef('hidden-delta-formula') + '.</p>';
      explanation += labEquation('L3', boxedResult(deltaSymbol + '&\\approx ' +
        tagged('(' + number(activationGradient, 6) + ')', activationSlope) +
        tagged('(' + number(slope, 6) + ')', sigmoidSlope), deltaSymbol, delta));
    }
    const incomingSource = layer === 1
      ? labRef('F0')
      : labRef(forwardLabel(layer - 1, 1)) + ' and ' + labRef(forwardLabel(layer - 1, 2));
    explanation += '<p>For the parameter gradients, use the delta in ' + labRef('L3') +
      ' and the incoming activations from ' + incomingSource + ' in ' + mainRef('parameter-gradients') + '.</p>';
    const incoming = activations[layer - 1];
    const biasGradient = '\\frac{\\partial C}{\\partial b_{' + unit + '}^{(' + layer + ')}}';
    explanation += labEquation('L4', boxedResult(biasGradient + '&\\approx ' +
      tagged('(' + number(delta, 6) + ')', deltaSymbol) + '(1)', biasGradient, delta));
    incoming.forEach((activation, index) => {
      const weightGradient = '\\frac{\\partial C}{\\partial w_{' + unit + (index + 1) + '}^{(' + layer + ')}}';
      explanation += labEquation('L' + (index + 5), boxedResult(weightGradient + '&\\approx ' +
        tagged('(' + number(delta, 6) + ')', deltaSymbol) +
        tagged('(' + number(activation, 6) + ')', 'a_' + (index + 1) + '^{(' + (layer - 1) + ')}'),
        weightGradient, delta * activation));
    });
    document.getElementById('deep-readout').innerHTML = explanation;

    const epsilon = 0.00001;
    function lossWithNudge(change) {
      const changed = structuredClone(layers);
      changed[0].weights[0][0] += change;
      return forward(changed).loss;
    }
    const plus = lossWithNudge(epsilon);
    const minus = lossWithNudge(-epsilon);
    const numerical = (plus - minus) / (2 * epsilon);
    const analytic = deltas[1][0] * input[0];
    document.getElementById('deep-check').innerHTML =
      '<p>Hold all other parameters fixed. Add and subtract ' + math('\\varepsilon=10^{-5}') +
      ' from ' + math('w_{11}^{(1)}') + ' in ' + labRef('P1') + ', the weight from input 1 to the first trainable neuron. ' +
      'Use the cost in ' + mainRef('cost') + ' for each forward pass.</p>' +
      labEquation('G0', '\\begin{aligned}C_+&\\approx ' + number(plus, 12) +
        ',\\\\ C_-&\\approx ' + number(minus, 12) + '.\\end{aligned}') +
      '<p>Subtract the costs in ' + labRef('G0') + ' and divide by the distance between the two weights, ' +
      math('2\\varepsilon') + '.</p>' +
      labEquation('G1', '\\begin{gathered}' + [
        '\\frac{C_+-C_-}{2\\varepsilon}\\approx ' + number(numerical, 9) + ',',
        '\\frac{\\partial C}{\\partial w_{11}^{(1)}}\\approx ' + number(analytic, 9) + '.',
      ].join('\\\\') + '\\end{gathered}') +
      '<p>The first number uses the nudged costs from ' + labRef('G0') +
      '. The second uses the delta in ' + labRef('B1') + ', the input in ' +
      labRef('F0') + ', and ' + mainRef('parameter-gradients') + '.</p>';
    stepButton.disabled = layer === 1;
  }

  function startAtOutput() {
    inspectedLayer = Number(depthControl.value);
    renderInspection();
  }

  document.getElementById('deep-reset').addEventListener('click', startAtOutput);
  depthControl.addEventListener('change', startAtOutput);
  neuronControl.addEventListener('change', renderInspection);
  stepButton.addEventListener('click', () => {
    inspectedLayer -= 1;
    renderInspection();
  });
  startAtOutput();
}

function revealLinkedEquation(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  let opened = false;
  let disclosure = target.closest('details');
  while (disclosure) {
    if (!disclosure.open) {
      disclosure.open = true;
      opened = true;
    }
    disclosure = disclosure.parentElement.closest('details');
  }
  if (opened) requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
}
window.addEventListener('hashchange', () => revealLinkedEquation(location.hash));
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;
  const link = event.target.closest('a.equation-reference');
  if (link) revealLinkedEquation(link.hash);
});
revealLinkedEquation(location.hash);
