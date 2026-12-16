import { useRef } from 'react';
import type { KeyboardEvent } from 'react';

import type { CustomConfig, CustomizerTabId, ProductTemplate } from '../../types/customizer';
import { ColorSwatchGrid } from './ColorSwatchGrid';
import { FinishSelector } from './FinishSelector';
import { HardwareControls } from './HardwareControls';
import { KeycapSwitchControls } from './KeycapSwitchControls';
import { TextFontControls } from './TextFontControls';

export interface CustomizerTabsProps {
  template: ProductTemplate;
  config: CustomConfig;
  activeTab: CustomizerTabId;
  onTabChange: (tab: CustomizerTabId) => void;
  onChange: (updater: (prev: CustomConfig) => CustomConfig) => void;
}

function getTabLabel(tabId: CustomizerTabId, template: ProductTemplate): string {
  switch (tabId) {
    case 'colors':
      return 'Colors & Finish';
    case 'text':
      return 'Text & Font';
    case 'keycaps':
      return !template.supportsKeycaps && !template.supportsSwitch
        ? 'Charms & Extras'
        : 'Keycaps & Switch';
    case 'hardware':
      return 'Hardware';
  }
}

export function CustomizerTabs({
  template,
  config,
  activeTab,
  onTabChange,
  onChange,
}: CustomizerTabsProps) {
  const tabs: CustomizerTabId[] =
    template.availableTabs.length > 0
      ? template.availableTabs
      : ['colors', 'text', 'keycaps', 'hardware'];

  const effectiveTab = tabs.includes(activeTab) ? activeTab : tabs[0];
  const tabRefs = useRef<Partial<Record<CustomizerTabId, HTMLButtonElement | null>>>({});

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = tabs[nextIndex];
      onTabChange(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  return (
    <div className="tactile-card overflow-hidden bg-white">
      <div
        role="tablist"
        aria-label="Customizer sections"
        className="grid grid-cols-2 gap-1.5 border-b-2 border-[#1E293B] bg-[#FFF8E7] p-2.5 sm:grid-cols-4"
      >
        {tabs.map((tabId, index) => {
          const isSelected = effectiveTab === tabId;
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[tabId] = el;
              }}
              id={`customizer-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`customizer-panel-${tabId}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onTabChange(tabId)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`rounded-xl border-2 px-2.5 py-2 text-center font-heading text-xs font-bold transition-colors ${
                isSelected
                  ? 'border-[#1E293B] bg-[#FFE66D] text-[#1E293B] shadow-[0_2px_0_#1E293B]'
                  : 'border-transparent bg-transparent text-slate-700 hover:border-[#1E293B]/30 hover:bg-white'
              }`}
            >
              {getTabLabel(tabId, template)}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-5">
        {tabs.map((tabId) => {
          const isActive = effectiveTab === tabId;
          return (
            <div
              key={tabId}
              role="tabpanel"
              id={`customizer-panel-${tabId}`}
              aria-labelledby={`customizer-tab-${tabId}`}
              hidden={!isActive}
            >
              {isActive && tabId === 'colors' && (
                <div className="space-y-6">
                  <ColorSwatchGrid config={config} template={template} onChange={onChange} />
                  <div className="border-t-2 border-[#1E293B]/10 pt-5">
                    <FinishSelector
                      finish={config.finish}
                      onSelectFinish={(nextFinish) =>
                        onChange((prev) => ({ ...prev, finish: nextFinish }))
                      }
                    />
                  </div>
                </div>
              )}

              {isActive && tabId === 'text' && (
                <TextFontControls config={config} template={template} onChange={onChange} />
              )}

              {isActive && tabId === 'keycaps' && (
                <KeycapSwitchControls config={config} template={template} onChange={onChange} />
              )}

              {isActive && tabId === 'hardware' && (
                <HardwareControls config={config} template={template} onChange={onChange} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
