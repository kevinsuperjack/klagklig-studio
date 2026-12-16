import {
  CHARM_SPEC_MAP,
  DESK_STAND_FEE,
  FILAMENT_FINISH_MAP,
  FONT_OPTION_MAP,
  formatColorWithLabel,
  getOwnMapValue,
  getProductTemplate,
  HARDWARE_FINISH_MAP,
  KEYCAP_SHAPE_MAP,
  MULTI_COLOR_KEYCAPS_FEE,
  sanitizeLoneSurrogates,
  SWITCH_SPEC_MAP,
} from '../data/catalog';
import type {
  CartItem,
  CustomConfig,
  PricingBreakdown,
  PricingLineItem,
} from '../types/customizer';

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatUsd(amount: number): string {
  return `$${roundCurrency(amount).toFixed(2)}`;
}

export function calculatePricingBreakdown(config: CustomConfig): PricingBreakdown {
  const template = getProductTemplate(config.productId);
  const finishSpec = getOwnMapValue(
    FILAMENT_FINISH_MAP,
    config.finish,
    FILAMENT_FINISH_MAP.matte,
  );
  const keycapSpec = getOwnMapValue(
    KEYCAP_SHAPE_MAP,
    config.keycapShape,
    KEYCAP_SHAPE_MAP.dsa,
  );
  const switchSpec = getOwnMapValue(
    SWITCH_SPEC_MAP,
    config.switchType,
    SWITCH_SPEC_MAP['clicky-blue'],
  );
  const charmSpec = getOwnMapValue(CHARM_SPEC_MAP, config.charmIcon, CHARM_SPEC_MAP.none);
  const hardwareSpec = getOwnMapValue(
    HARDWARE_FINISH_MAP,
    config.hardwareFinish,
    HARDWARE_FINISH_MAP.silver,
  );

  const basePrice = roundCurrency(template.basePrice);
  const finishUpgrade = roundCurrency(finishSpec.priceDelta);
  const keycapShapeUpgrade = template.supportsKeycaps
    ? roundCurrency(keycapSpec.priceDelta)
    : 0;
  const switchUpgrade = template.supportsSwitch
    ? roundCurrency(switchSpec.priceDelta)
    : 0;

  let multiColorKeycapsFee = 0;
  if (template.id === 'fidget-bar') {
    const normalized = config.keycapColors
      .slice(0, 4)
      .map((color) => color.trim().toUpperCase())
      .filter((color) => color.length > 0);
    if (new Set(normalized).size > 1) {
      multiColorKeycapsFee = MULTI_COLOR_KEYCAPS_FEE;
    }
  }

  const charmFee = template.supportsCharm ? roundCurrency(charmSpec.priceDelta) : 0;
  const deskStandFee =
    template.supportsDeskStand && config.includeDeskStand ? DESK_STAND_FEE : 0;
  const hardwareUpgrade =
    template.supportsKeyring && config.includeKeyring
      ? roundCurrency(hardwareSpec.priceDelta)
      : 0;

  const unitPrice = roundCurrency(
    basePrice +
      finishUpgrade +
      keycapShapeUpgrade +
      switchUpgrade +
      multiColorKeycapsFee +
      charmFee +
      deskStandFee +
      hardwareUpgrade,
  );

  const lineItems: PricingLineItem[] = [
    { label: `${template.name} Base`, amount: basePrice },
  ];

  if (finishUpgrade > 0) {
    lineItems.push({ label: `Finish: ${finishSpec.label}`, amount: finishUpgrade });
  }
  if (keycapShapeUpgrade > 0) {
    lineItems.push({ label: `Keycap: ${keycapSpec.label}`, amount: keycapShapeUpgrade });
  }
  if (switchUpgrade > 0) {
    lineItems.push({ label: `Switch: ${switchSpec.label}`, amount: switchUpgrade });
  }
  if (multiColorKeycapsFee > 0) {
    lineItems.push({ label: 'Multi-Color Keycaps', amount: multiColorKeycapsFee });
  }
  if (charmFee > 0) {
    lineItems.push({ label: `Charm: ${charmSpec.label}`, amount: charmFee });
  }
  if (deskStandFee > 0) {
    lineItems.push({ label: 'Matching Desk Stand', amount: deskStandFee });
  }
  if (hardwareUpgrade > 0) {
    lineItems.push({ label: `Hardware: ${hardwareSpec.label}`, amount: hardwareUpgrade });
  }

  return {
    basePrice,
    finishUpgrade,
    keycapShapeUpgrade,
    switchUpgrade,
    multiColorKeycapsFee,
    charmFee,
    deskStandFee,
    hardwareUpgrade,
    unitPrice,
    lineItems,
  };
}

export function calculateUnitPrice(config: CustomConfig): number {
  return calculatePricingBreakdown(config).unitPrice;
}

export function formatOrderSummary(items: CartItem[]): string {
  if (!items || items.length === 0) {
    return 'No items in order.';
  }

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + roundCurrency(item.unitPrice * item.quantity), 0),
  );

  const lines: string[] = [
    '🧩 KlagKlig Studio — Custom 3D Order',
    '========================================',
  ];

  items.forEach((item, index) => {
    const config = item.config;
    const template = getProductTemplate(config.productId);
    const finishSpec = getOwnMapValue(
      FILAMENT_FINISH_MAP,
      config.finish,
      FILAMENT_FINISH_MAP.matte,
    );
    const fontOption = getOwnMapValue(FONT_OPTION_MAP, config.fontId, FONT_OPTION_MAP.jua);
    const switchSpec = getOwnMapValue(
      SWITCH_SPEC_MAP,
      config.switchType,
      SWITCH_SPEC_MAP['clicky-blue'],
    );
    const keycapSpec = getOwnMapValue(
      KEYCAP_SHAPE_MAP,
      config.keycapShape,
      KEYCAP_SHAPE_MAP.dsa,
    );
    const charmSpec = getOwnMapValue(CHARM_SPEC_MAP, config.charmIcon, CHARM_SPEC_MAP.none);
    const hardwareSpec = getOwnMapValue(
      HARDWARE_FINISH_MAP,
      config.hardwareFinish,
      HARDWARE_FINISH_MAP.silver,
    );

    const lineTotal = roundCurrency(item.unitPrice * item.quantity);
    lines.push(
      `${index + 1}. ${template.name} x${item.quantity} — ${formatUsd(lineTotal)} (${formatUsd(item.unitPrice)} ea)`,
    );

    let colorsLine = `   • Colors: Base ${formatColorWithLabel(config.baseColor)} | Rim ${formatColorWithLabel(config.rimColor)}`;
    if (template.id === 'fidget-bar') {
      const slots = Array.from({ length: 4 }, (_, slotIdx) => {
        return (
          config.keycapColors[slotIdx] ??
          config.keycapColors[0] ??
          template.defaultConfig.keycapColors[slotIdx] ??
          '#FFE66D'
        );
      });
      colorsLine += ` | Keycaps: ${slots.map(formatColorWithLabel).join(', ')}`;
    } else if (template.supportsKeycaps) {
      const singleCapColor =
        config.keycapColors[0] ?? template.defaultConfig.keycapColors[0] ?? '#FFE66D';
      colorsLine += ` | Keycap: ${formatColorWithLabel(singleCapColor)}`;
    }
    lines.push(colorsLine);

    lines.push(`   • Finish: ${finishSpec.label}`);

    const trimmedText = config.text.trim();
    if (!trimmedText) {
      lines.push('   • Text: (none)');
    } else {
      lines.push(
        `   • Text: "${trimmedText}" (${fontOption.label}, ${formatColorWithLabel(config.textColor)})`,
      );
    }

    if (template.supportsSwitch || template.supportsKeycaps) {
      lines.push(`   • Switch & Keycap: ${switchSpec.label} | ${keycapSpec.label}`);
    }

    if (template.supportsCharm && charmSpec.id !== 'none') {
      lines.push(`   • Charm: ${charmSpec.label}`);
    }

    if (template.supportsDeskStand) {
      lines.push(`   • Desk Stand: ${config.includeDeskStand ? 'Yes' : 'No'}`);
      const trimmedNfcUrl = config.nfcUrl?.trim();
      if (trimmedNfcUrl) {
        lines.push(`   • NFC Link: ${trimmedNfcUrl}`);
      }
    }

    if (template.supportsKeyring) {
      lines.push(
        `   • Hardware: ${config.includeKeyring ? hardwareSpec.label : 'No keyring'}`,
      );
    }
  });

  lines.push('----------------------------------------');
  lines.push(`Items: ${totalQuantity} | Subtotal: ${formatUsd(subtotal)}`);
  lines.push('Made to order • Ready to confirm via studio chat!');

  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(
  items: CartItem[],
  phoneNumber?: string,
): string {
  const safeSummary = sanitizeLoneSurrogates(formatOrderSummary(items));
  const encodedText = encodeURIComponent(safeSummary);
  const digits = phoneNumber?.replace(/[^\d]/g, '') ?? '';
  if (digits.length > 0) {
    return `https://wa.me/${digits}?text=${encodedText}`;
  }
  return `https://api.whatsapp.com/send?text=${encodedText}`;
}
