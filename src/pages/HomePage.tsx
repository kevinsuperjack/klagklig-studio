import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  ChevronDown,
  Cpu,
  Layers,
  PackageCheck,
  Sparkles,
  Volume2,
  Wrench,
} from 'lucide-react';

import { CustomizerCanvas } from '../components/canvas/CustomizerCanvas';
import {
  FILAMENT_COLORS,
  FILAMENT_FINISHES,
  PRODUCT_TEMPLATES,
  PRODUCT_TEMPLATE_MAP,
  SWITCH_SPECS,
  getColorNameByHex,
  getOwnMapValue,
} from '../data/catalog';
import { playSwitchSound } from '../utils/sound';
import type { ProductTemplate, ProductTemplateId, SwitchType } from '../types/customizer';

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  accentBg: string;
  icon: typeof Box;
}

const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    number: '01',
    title: '1. Design in 3D',
    description:
      'Pick filament colors, raised 3D lettering, keycap silhouettes, and switch acoustics in the live studio.',
    accentBg: 'bg-[#FFE66D]',
    icon: Box,
  },
  {
    number: '02',
    title: '2. Multi-Color Print',
    description:
      'Each shell, rim, and raised text layer is printed to order on calibrated multi-filament studio printers.',
    accentBg: 'bg-[#9CE5C9]',
    icon: Layers,
  },
  {
    number: '03',
    title: '3. Hand-Assembled Switches',
    description:
      'Genuine mechanical switches, sculpted keycaps, charms, and split keyrings are fitted and click-tested by hand.',
    accentBg: 'bg-[#FF8FAB]',
    icon: Wrench,
  },
  {
    number: '04',
    title: '4. Shipped',
    description:
      'Packed in protective studio mailers with your encoded NFC tag or custom keyring, ready for your desk or bag.',
    accentBg: 'bg-[#C8B6FF]',
    icon: PackageCheck,
  },
];

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'nfc-compatibility',
    question: 'Are the NFC Tap Badges compatible with both iPhone and Android?',
    answer:
      'Yes! Every NFC Tap Badge embeds an NTAG215 chip encoded with your custom link before shipping. Modern iPhones (iOS 13+) and NFC-enabled Android phones read the tag automatically with a quick tap near the top or back of the phone — no app required.',
  },
  {
    id: 'durability-materials',
    question: 'How durable are the 3D-printed shells, raised text, and keyrings?',
    answer:
      'Our Matte PLA and Silk PLA parts are printed with thick outer walls and solid infill around the switch socket for daily pocket carry. For extra impact and heat resistance on bags or keys, choose Glossy PETG plus our stainless or plated split keyring hardware.',
  },
  {
    id: 'lead-time',
    question: 'What is the typical production lead time and shipping schedule?',
    answer:
      'Because every clicker, fidget bar, keychain, and badge is custom-printed and hand-assembled to order, studio production takes 2–4 business days before dispatch. Standard tracked shipping arrives in 3–7 business days depending on your region.',
  },
  {
    id: 'bulk-orders',
    question: 'Do you accept bulk, team, or event custom orders?',
    answer:
      'Absolutely! Whether you need branded NFC badges for a conference, custom-name clickers for a mechanical keyboard meetup, or party favors, build a sample in the 3D Studio and send your spec via Copy Order Spec or WhatsApp for batch pricing.',
  },
];

function getUniqueTemplateColors(template: ProductTemplate): string[] {
  const raw = [
    template.defaultConfig.baseColor,
    template.defaultConfig.rimColor,
    ...template.defaultConfig.keycapColors,
  ];
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const hex of raw) {
    const upper = hex.trim().toUpperCase();
    if (!seen.has(upper)) {
      seen.add(upper);
      unique.push(hex);
    }
  }
  return unique;
}

function getFinishOrbClass(finishId: string): string {
  switch (finishId) {
    case 'silk':
      return 'bg-gradient-to-br from-[#FFCAD4] via-[#FF8FAB] to-[#C8B6FF] shadow-inner';
    case 'glossy':
      return 'bg-gradient-to-br from-[#FFFFFF] via-[#3A86FF] to-[#1E293B] shadow-inner';
    default:
      return 'bg-[#9CE5C9]';
  }
}

export function HomePage() {
  const [activePreviewId, setActivePreviewId] = useState<ProductTemplateId>('single-clicker');
  const [playingSwitchId, setPlayingSwitchId] = useState<SwitchType | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const soundTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (soundTimerRef.current !== null) {
        window.clearTimeout(soundTimerRef.current);
      }
    };
  }, []);

  const activeTemplate = getOwnMapValue(
    PRODUCT_TEMPLATE_MAP,
    activePreviewId,
    PRODUCT_TEMPLATE_MAP['single-clicker'],
  );

  const handleBrowseTemplates = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleTestSound = (switchType: SwitchType) => {
    playSwitchSound(switchType);
    setPlayingSwitchId(switchType);
    if (soundTimerRef.current !== null) {
      window.clearTimeout(soundTimerRef.current);
    }
    soundTimerRef.current = window.setTimeout(() => {
      setPlayingSwitchId(null);
      soundTimerRef.current = null;
    }, 240);
  };

  return (
    <div className="bg-[#FFFDF7] text-[#1E293B]">
      {/* Hero Section */}
      <section className="studio-grid-bg border-b-2 border-[#1E293B]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16 lg:px-8">
          <div className="lg:col-span-6">
            <span className="tactile-pill inline-flex items-center gap-2 bg-[#FFE66D] px-3.5 py-1 text-xs font-bold tracking-wider text-[#1E293B] uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Made-to-Order 3D Studio
            </span>

            <h1 className="mt-5 font-display text-4xl leading-[1.08] font-bold tracking-tight text-[#1E293B] sm:text-5xl lg:text-6xl">
              Click, Snap &amp; Customize in Live 3D.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg">
              Build your own tactile mechanical switch clicker, 4-key fidget bar, raised-text name
              keychain, or NTAG215 NFC badge. Spin the model, pick from 16 studio filaments, and
              audition real switch clicks before we print.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                to="/custom"
                className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#FFE66D] px-6 py-3 font-heading text-base font-bold text-[#1E293B]"
              >
                <span>Launch 3D Studio</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <a
                href="#shop"
                onClick={handleBrowseTemplates}
                className="tactile-btn inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-heading text-base font-bold text-[#1E293B]"
              >
                <span>Browse Templates</span>
              </a>
            </div>

            <div className="mt-8 flex flex-wrap gap-2.5 text-xs font-bold text-[#1E293B]">
              <span className="rounded-full border-2 border-[#1E293B] bg-[#9CE5C9] px-3 py-1">
                16 Studio Filaments
              </span>
              <span className="rounded-full border-2 border-[#1E293B] bg-[#FF8FAB] px-3 py-1">
                3 Mechanical Switch Profiles
              </span>
              <span className="rounded-full border-2 border-[#1E293B] bg-[#C8B6FF] px-3 py-1">
                Hand-Assembled to Order
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="tactile-card bg-white p-4 sm:p-5">
              <div
                role="group"
                aria-label="Preview 3D product template"
                className="mb-3.5 flex flex-wrap gap-2"
              >
                {PRODUCT_TEMPLATES.map((template) => {
                  const isActive = activePreviewId === template.id;
                  return (
                    <button
                      key={template.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActivePreviewId(template.id)}
                      className={`rounded-full border-2 border-[#1E293B] px-3 py-1.5 text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-[#FFE66D] text-[#1E293B] shadow-[0_2px_0_#1E293B]'
                          : 'bg-[#FFF8E7] text-[#1E293B] hover:bg-white'
                      }`}
                    >
                      {template.name}
                    </button>
                  );
                })}
              </div>

              <CustomizerCanvas
                config={activeTemplate.defaultConfig}
                compact
                initialAutoRotate
                className="h-[320px] w-full sm:h-[360px] lg:h-[380px]"
              />

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#1E293B] bg-[#FFF8E7] px-4 py-3">
                <div>
                  <p className="font-heading text-base font-bold text-[#1E293B]">
                    {activeTemplate.name}
                  </p>
                  <p className="text-xs font-medium text-slate-600">
                    {activeTemplate.dimensionsMm}
                    {activeTemplate.supportsSwitch
                      ? ' • Drag to orbit • Click keycap to test sound'
                      : ' • Drag to orbit & inspect 3D relief'}
                  </p>
                </div>

                <Link
                  to={`/custom/${activeTemplate.slug}`}
                  className="tactile-btn inline-flex items-center gap-1.5 rounded-full bg-[#9CE5C9] px-4 py-2 text-xs font-bold text-[#1E293B]"
                >
                  <span>Customize This</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* #shop Product Grid */}
      <section
        id="shop"
        aria-labelledby="shop-heading"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="tactile-pill inline-block bg-[#9CE5C9] px-3 py-1 text-xs font-bold tracking-wider text-[#1E293B] uppercase">
              Customizable Templates
            </span>
            <h2
              id="shop-heading"
              className="mt-3 font-heading text-3xl font-bold text-[#1E293B] sm:text-4xl"
            >
              Pick Your 3D Canvas
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-600">
            Start from any KlagKlig studio template and dial in every color, font, finish, switch,
            and charm in real time.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PRODUCT_TEMPLATES.map((template) => {
            const colorChips = getUniqueTemplateColors(template);
            return (
              <article
                key={template.id}
                className="tactile-card flex flex-col justify-between p-5"
              >
                <div>
                  <div
                    className="studio-grid-bg relative flex h-36 flex-col justify-between rounded-2xl border-2 border-[#1E293B] p-3.5"
                    style={{
                      backgroundColor: `${template.defaultConfig.baseColor}33`,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {template.badge ? (
                        <span className="rounded-full border border-[#1E293B] bg-[#FFE66D] px-2.5 py-0.5 text-[11px] font-bold text-[#1E293B]">
                          {template.badge}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="rounded-full border border-[#1E293B] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1E293B]">
                        {template.dimensionsMm}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E293B] shadow-[0_2px_0_#1E293B]"
                        style={{ backgroundColor: template.defaultConfig.baseColor }}
                        aria-hidden="true"
                      >
                        <span
                          className="h-5 w-5 rounded-md border border-[#1E293B]"
                          style={{ backgroundColor: template.defaultConfig.rimColor }}
                        />
                      </span>
                      <span className="rounded-lg border border-[#1E293B] bg-white/95 px-2.5 py-1 font-jua text-sm text-[#1E293B]">
                        {template.defaultConfig.text}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-4 font-heading text-xl font-bold text-[#1E293B]">
                    {template.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {template.shortTagline}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    {colorChips.map((hex) => {
                      const label = getColorNameByHex(hex) ?? hex;
                      return (
                        <span
                          key={hex}
                          title={label}
                          aria-label={label}
                          className="h-5 w-5 rounded-full border-2 border-[#1E293B]"
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t-2 border-[#1E293B]/10 pt-4">
                  <div>
                    <span className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      Starts at
                    </span>
                    <span className="font-heading text-lg font-bold text-[#1E293B]">
                      ${template.basePrice.toFixed(2)}
                    </span>
                  </div>

                  <Link
                    to={`/custom/${template.slug}`}
                    className="tactile-btn inline-flex items-center gap-1.5 rounded-full bg-[#FFE66D] px-4 py-2 text-xs font-bold text-[#1E293B]"
                  >
                    <span>Customize in 3D</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* #materials Filament Finishes & Mechanical Switch Guide */}
      <section
        id="materials"
        aria-labelledby="materials-heading"
        className="border-y-2 border-[#1E293B] bg-[#FFF8E7] scroll-mt-20"
      >
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="tactile-pill inline-block bg-[#FF8FAB] px-3 py-1 text-xs font-bold tracking-wider text-[#1E293B] uppercase">
              Materials &amp; Acoustics
            </span>
            <h2
              id="materials-heading"
              className="mt-3 font-heading text-3xl font-bold text-[#1E293B] sm:text-4xl"
            >
              Filament Finishes &amp; Switch Sound Guide
            </h2>
            <p className="mt-2 text-sm text-slate-700 sm:text-base">
              Pair 16 curated filament shades with three surface finishes and genuine mechanical
              switches you can audition right here.
            </p>
          </div>

          {/* Finishes */}
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {FILAMENT_FINISHES.map((finish) => (
              <div key={finish.id} className="tactile-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`h-11 w-11 shrink-0 rounded-2xl border-2 border-[#1E293B] ${getFinishOrbClass(
                        finish.id,
                      )}`}
                    />
                    <div>
                      <h3 className="font-heading text-lg font-bold text-[#1E293B]">
                        {finish.label}
                      </h3>
                      <span className="inline-block rounded-full border border-[#1E293B] bg-[#FFF8E7] px-2.5 py-0.5 text-xs font-bold text-[#1E293B]">
                        {finish.priceDelta === 0
                          ? 'Included'
                          : `+$${finish.priceDelta.toFixed(2)}`}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{finish.description}</p>
              </div>
            ))}
          </div>

          {/* 16 Filament Colors Strip */}
          <div className="tactile-card mt-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-base font-bold text-[#1E293B]">
                16 Studio Filament Colors
              </h3>
              <span className="text-xs font-semibold text-slate-600">
                Mix &amp; match across base, rim, keycaps, and raised text
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
              {FILAMENT_COLORS.map((color) => (
                <div
                  key={color.id}
                  className="flex items-center gap-2 rounded-xl border border-[#1E293B]/25 bg-[#FFFDF7] px-2.5 py-1.5"
                >
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 rounded-full border border-[#1E293B]"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="truncate text-xs font-semibold text-[#1E293B]">
                    {color.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Mechanical Switch Sound Guide */}
          <div className="mt-10">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-[#1E293B]" aria-hidden="true" />
              <h3 className="font-heading text-2xl font-bold text-[#1E293B]">
                Mechanical Switch Guide
              </h3>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
              {SWITCH_SPECS.map((sw) => {
                const isPlaying = playingSwitchId === sw.id;
                return (
                  <div key={sw.id} className="tactile-card flex flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E293B]"
                            style={{ backgroundColor: sw.stemColor }}
                          >
                            <span className="h-3.5 w-3.5 rounded-sm border border-[#1E293B] bg-white/85" />
                          </span>
                          <div>
                            <h4 className="font-heading text-lg font-bold text-[#1E293B]">
                              {sw.label}
                            </h4>
                            <p className="text-xs font-bold text-slate-600">{sw.feel}</p>
                          </div>
                        </div>

                        <span className="rounded-full border border-[#1E293B] bg-[#FFF8E7] px-2.5 py-0.5 text-xs font-bold text-[#1E293B]">
                          {sw.actuationForce}
                        </span>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-slate-600">
                        {sw.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5">
                      <span className="text-xs font-bold text-[#1E293B]">
                        {sw.priceDelta === 0 ? 'Included' : `+$${sw.priceDelta.toFixed(2)}`}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleTestSound(sw.id)}
                        aria-label={`Test ${sw.label} sound`}
                        data-playing={isPlaying ? 'true' : 'false'}
                        className={`tactile-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-[#1E293B] ${
                          isPlaying ? 'bg-[#9CE5C9]' : 'bg-[#FFE66D]'
                        }`}
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>Test Sound</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* #faq Workflow & Accordion */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
      >
        <div>
          <span className="tactile-pill inline-block bg-[#C8B6FF] px-3 py-1 text-xs font-bold tracking-wider text-[#1E293B] uppercase">
            How It&apos;s Made
          </span>
          <h2
            id="faq-heading"
            className="mt-3 font-heading text-3xl font-bold text-[#1E293B] sm:text-4xl"
          >
            From 3D Canvas to Your Pocket
          </h2>
        </div>

        {/* 4-Step Workflow */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((step) => {
            const StepIcon = step.icon;
            return (
              <div key={step.number} className="tactile-card p-5">
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E293B] ${step.accentBg}`}
                  >
                    <StepIcon className="h-5 w-5 text-[#1E293B]" aria-hidden="true" />
                  </span>
                  <span className="font-jua text-2xl text-[#1E293B]/35">{step.number}</span>
                </div>
                <h3 className="mt-4 font-heading text-lg font-bold text-[#1E293B]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* FAQ Accordion */}
        <div className="mt-14 max-w-3xl">
          <h3 className="font-heading text-2xl font-bold text-[#1E293B]">
            Frequently Asked Questions
          </h3>

          <div className="mt-5 space-y-3">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              const buttonId = `faq-btn-${item.id}`;
              const panelId = `faq-panel-${item.id}`;

              return (
                <div key={item.id} className="tactile-card overflow-hidden">
                  <button
                    type="button"
                    id={buttonId}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqId((prev) => (prev === item.id ? null : item.id))}
                    className="flex w-full items-center justify-between gap-4 bg-white px-5 py-4 text-left font-heading text-base font-bold text-[#1E293B] transition-colors hover:bg-[#FFF8E7]"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="border-t-2 border-[#1E293B]/15 bg-[#FFF8E7] px-5 py-4 text-sm leading-relaxed text-slate-700"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
