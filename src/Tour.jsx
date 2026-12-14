import { useLayoutEffect, useRef, useState } from 'react';
import { TourReverse } from './PokemonRainbowCard';
import { ArrowRight, Download, Search, Move } from 'lucide-react';

const steps = [
  ['Explore the gallery', 'Drag to move. Use + and − to zoom.'],
  ['Find a Pokémon', 'Search by name or number, or filter by type.'],
  ['Flip the card', 'Tap to flip. Download your card as a PNG.']
];

function Artwork({ atlas, index }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const size = atlas.canvas.width / atlas.cols;
    ref.current.getContext('2d').drawImage(atlas.canvas, index % atlas.cols * size,
      Math.floor(index / atlas.cols) * size, size, size, 0, 0, 104, 104);
  }, [atlas, index]);
  return <canvas width="104" height="104" ref={ref} />;
}

function Demo({ atlas, step }) {
  const found = atlas.items.findIndex(item => item?.name === 'pikachu');
  const index = found < 0 ? Math.max(0, atlas.items.findIndex(Boolean)) : found;
  const name = atlas.items[index]?.formattedName;
  return (
    <div className="tour-demo" aria-hidden="true">
      {step === 0 && <>
        <div className="tour-mosaic">
          {Array.from({ length: 21 }, (_, i) =>
            <Artwork key={i} atlas={atlas} index={(index + i + atlas.items.length - 10) % atlas.items.length} />)}
        </div>
        <Move className="tour-drag" size={34} />
      </>}
      {step === 1 && <>
        <div className="tour-query"><Search size={15} /><span>{name}</span></div>
        <div className="tour-result"><Artwork atlas={atlas} index={index} /></div>
      </>}
      {step === 2 && <>
        <div className="tour-card">
          <div className="tour-card-front"><Artwork atlas={atlas} index={index} />{name}</div>
          <TourReverse atlas={atlas} index={index} />
        </div>
        <Download className="tour-save" size={30} />
      </>}
    </div>
  );
}

export default function Tour({ atlas, onFinish }) {
  const [step, setStep] = useState(0);
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const finish = () => {
    const el = dialog.current;
    if (!el.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onFinish();
    if (el.dataset.leaving) return;
    el.dataset.leaving = 'true';
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = onFinish;
  };
  return (
    <dialog className="tour" ref={dialog} aria-labelledby="tour-title" aria-describedby="tour-copy"
      onCancel={event => { event.preventDefault(); finish(); }}>
      <header><strong>PokéPrismm</strong><button onClick={finish}>Skip</button></header>
      <section className="tour-stage">
        <div key={step} className="tour-content" aria-live="polite">
          <Demo atlas={atlas} step={step} />
          <h2 id="tour-title">{steps[step][0]}</h2>
          <p id="tour-copy">{steps[step][1]}</p>
        </div>
        <span aria-label={`Step ${step + 1} of 3`} className="tour-steps">
            {steps.map(([title], i) => <i key={title} data-active={i === step} />)}
        </span>
        <footer>
          {step > 0 && <button onClick={() => setStep(step - 1)}>Back</button>}
          <button className="tour-next" onClick={() => step === 2 ? finish() : setStep(step + 1)}>
            {step === 2 ? 'Get Started' : 'Next'} <ArrowRight size={15} />
          </button>
        </footer>
      </section>
    </dialog>
  );
}
