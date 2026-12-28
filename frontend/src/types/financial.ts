export type WeightUnit = 'kg' | 'quintal' | 'metric_ton' | 'bag';

export interface FinancialField<T> {
  value: T | null;
  confidence: 'high' | 'medium' | 'low' | 'missing';
  source: 'extracted' | 'user_confirmed' | 'manual';
  notes?: string;
}

export interface FarmerSaleRecord {
  cropName: FinancialField<string>;
  grossWeight: FinancialField<string>;
  grossWeightUnit: WeightUnit;
  weightDeduction: FinancialField<string>;
  weightDeductionUnit: WeightUnit;
  bagWeightKg?: FinancialField<string>;
  ratePerQuintal: FinancialField<string>;
  additionalCharges: FinancialField<string>;
  receivedPayment: FinancialField<string>;
  
  // Critical Guardrail: farmer must confirm extracted or entered values before calculation
  isConfirmedByFarmer: boolean;
  hasUncertainFields: boolean;
}

export interface CalculationResult {
  netWeightQuintals: string;
  netWeightKg: string;
  grossAmountInr: string;
  totalChargesInr: string;
  expectedPaymentInr: string;
  receivedPaymentInr: string;
  differenceInr: string;
  isShortfall: boolean;
  isSurplus: boolean;
  isExactMatch: boolean;
}
