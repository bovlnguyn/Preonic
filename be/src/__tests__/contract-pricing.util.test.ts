import {
  calculateContractSettlementPrice,
  calculateFlexibleContractPrice,
} from '../utils/contract-pricing.util';

describe('Flexible contract pricing', () => {
  test('shares an upward market movement inside the signed range', () => {
    expect(calculateFlexibleContractPrice({
      basePrice: 20_000,
      marketPriceAtSigning: 20_000,
      marketPriceAtDelivery: 24_000,
      marketSharePercentage: 50,
      floorPrice: 18_000,
      ceilingPrice: 25_000,
    })).toEqual({
      provisionalPrice: 22_000,
      finalPrice: 22_000,
      wasClamped: false,
      boundary: null,
    });
  });

  test('never pays below the signed floor', () => {
    const result = calculateFlexibleContractPrice({
      basePrice: 20_000,
      marketPriceAtSigning: 20_000,
      marketPriceAtDelivery: 8_000,
      marketSharePercentage: 75,
      floorPrice: 16_000,
      ceilingPrice: 25_000,
    });
    expect(result.finalPrice).toBe(16_000);
    expect(result.boundary).toBe('floor');
  });

  test('never charges above the signed ceiling', () => {
    const result = calculateFlexibleContractPrice({
      basePrice: 20_000,
      marketPriceAtSigning: 20_000,
      marketPriceAtDelivery: 40_000,
      marketSharePercentage: 50,
      floorPrice: 16_000,
      ceilingPrice: 26_000,
    });
    expect(result.finalPrice).toBe(26_000);
    expect(result.boundary).toBe('ceiling');
  });

  test('rejects an invalid signed range', () => {
    expect(() => calculateFlexibleContractPrice({
      basePrice: 20_000,
      marketPriceAtSigning: 20_000,
      marketPriceAtDelivery: 22_000,
      marketSharePercentage: 50,
      floorPrice: 25_000,
      ceilingPrice: 18_000,
    })).toThrow('Khoang gia san-tran khong hop le');
  });

  test('uses the observed delivery price for a market contract', () => {
    expect(calculateContractSettlementPrice({
      pricingMethod: 'market',
      basePrice: 20_000,
      marketPriceAtSigning: 20_000,
      marketPriceAtDelivery: 23_500,
      marketSharePercentage: 0,
      floorPrice: 1,
      ceilingPrice: 1,
    }).finalPrice).toBe(23_500);
  });

  test('settles a flexible contract at its signed ceiling when delivery prices rise', () => {
    expect(calculateContractSettlementPrice({
      pricingMethod: 'flexible',
      basePrice: 15_000,
      marketPriceAtSigning: 15_000,
      marketPriceAtDelivery: 30_000,
      marketSharePercentage: 50,
      floorPrice: 10_000,
      ceilingPrice: 20_000,
    })).toEqual({
      provisionalPrice: 22_500,
      finalPrice: 20_000,
      wasClamped: true,
      boundary: 'ceiling',
    });
  });

  test('keeps the signed price for a fixed contract', () => {
    expect(calculateContractSettlementPrice({
      pricingMethod: 'fixed',
      basePrice: 20_000,
      marketPriceAtSigning: 0,
      marketPriceAtDelivery: 0,
      marketSharePercentage: 0,
      floorPrice: 0,
      ceilingPrice: 0,
    }).finalPrice).toBe(20_000);
  });
});
