export interface FlexiblePriceInput {
  basePrice: number;
  marketPriceAtSigning: number;
  marketPriceAtDelivery: number;
  marketSharePercentage: number;
  floorPrice: number;
  ceilingPrice: number;
}

export interface FlexiblePriceResult {
  provisionalPrice: number;
  finalPrice: number;
  wasClamped: boolean;
  boundary: 'floor' | 'ceiling' | null;
}

export type ContractPricingMethod = 'fixed' | 'market' | 'flexible';

export interface ContractSettlementPriceInput extends FlexiblePriceInput {
  pricingMethod: ContractPricingMethod;
}

const roundCurrency = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Công thức giá linh hoạt lưu trong hợp đồng:
 * base + share × (market at delivery - market at signing), sau đó chặn trong sàn/trần.
 */
export const calculateFlexibleContractPrice = (input: FlexiblePriceInput): FlexiblePriceResult => {
  const values = [
    input.basePrice,
    input.marketPriceAtSigning,
    input.marketPriceAtDelivery,
    input.marketSharePercentage,
    input.floorPrice,
    input.ceilingPrice,
  ];
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error('Thong so tinh gia phai la so huu han');
  }
  if (input.basePrice <= 0 || input.marketPriceAtSigning <= 0 || input.marketPriceAtDelivery <= 0) {
    throw new Error('Gia co so va gia thi truong phai lon hon 0');
  }
  if (input.marketSharePercentage < 0 || input.marketSharePercentage > 100) {
    throw new Error('Ty le chia se bien dong phai nam trong khoang 0-100');
  }
  if (input.floorPrice <= 0 || input.ceilingPrice <= 0 || input.floorPrice > input.ceilingPrice) {
    throw new Error('Khoang gia san-tran khong hop le');
  }

  const provisionalPrice = roundCurrency(
    input.basePrice
      + (input.marketSharePercentage / 100)
      * (input.marketPriceAtDelivery - input.marketPriceAtSigning)
  );
  const finalPrice = roundCurrency(Math.min(input.ceilingPrice, Math.max(input.floorPrice, provisionalPrice)));
  const boundary = provisionalPrice < input.floorPrice
    ? 'floor'
    : provisionalPrice > input.ceilingPrice
      ? 'ceiling'
      : null;

  return {
    provisionalPrice,
    finalPrice,
    wasClamped: boundary !== null,
    boundary,
  };
};

/**
 * Resolves the price payable at delivery from the pricing terms signed by both parties.
 * All prices passed here must already use the contract's unit (kg/tạ/tấn).
 */
export const calculateContractSettlementPrice = (
  input: ContractSettlementPriceInput
): FlexiblePriceResult => {
  if (!['fixed', 'market', 'flexible'].includes(input.pricingMethod)) {
    throw new Error('Phuong phap tinh gia khong hop le');
  }
  if (!Number.isFinite(input.basePrice) || input.basePrice <= 0) {
    throw new Error('Gia co so phai lon hon 0');
  }

  if (input.pricingMethod === 'fixed') {
    const finalPrice = roundCurrency(input.basePrice);
    return { provisionalPrice: finalPrice, finalPrice, wasClamped: false, boundary: null };
  }

  if (!Number.isFinite(input.marketPriceAtDelivery) || input.marketPriceAtDelivery <= 0) {
    throw new Error('Gia thi truong tai ky giao phai lon hon 0');
  }

  if (input.pricingMethod === 'market') {
    const finalPrice = roundCurrency(input.marketPriceAtDelivery);
    return { provisionalPrice: finalPrice, finalPrice, wasClamped: false, boundary: null };
  }

  return calculateFlexibleContractPrice(input);
};
