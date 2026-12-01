import fs from 'fs';
import path from 'path';

const readWorkspaceFile = (relativePath: string) =>
  fs.readFileSync(path.resolve(__dirname, '../../..', relativePath), 'utf8');

describe('Fresh database bootstrap data', () => {
  const seedSql = readWorkspaceFile('Preonic Database/02_Preonic_V2_SeedData.sql');

  test('keeps contract pricing and electronic-signature fields in both team database files', () => {
    const schemaSql = readWorkspaceFile('Preonic Database/01_Preonic_V2_CreateDatabase.sql');
    const requiredColumns = [
      'PricingMethod',
      'FloorPrice',
      'CeilingPrice',
      'MarketPriceAtSigning',
      'MarketPriceAtDelivery',
      'FinalPricePerUnit',
      'ContractSnapshotHash',
      'FarmerSignedAt',
      'EnterpriseSignedAt',
      'FarmerBusinessName',
      'EnterpriseBusinessName',
    ];

    requiredColumns.forEach((column) => {
      expect(schemaSql).toContain(column);
      expect(seedSql).toContain(`COL_LENGTH('dbo.Contracts','${column}')`);
    });
    expect(schemaSql).toContain('CK_Contracts_PricingMethod');
    expect(seedSql).toContain('CK_Contracts_PricingMethod');
  });

  test('provides ten demo products, each with a distinct public image URL', () => {
    const productIds = new Set(
      [...seedSql.matchAll(/'((?:10000000-0000-4000-8000-0000000000)\d{2})'/g)]
        .map((match) => match[1])
    );
    const imageUrls = new Set(
      [...seedSql.matchAll(/https:\/\/images\.unsplash\.com\/[^"']+/g)]
        .map((match) => match[0])
    );
    const imageJsonValues = [...seedSql.matchAll(/N'(\["https:\/\/images\.unsplash\.com\/[^']+"\])'/g)]
      .map((match) => match[1]);

    expect(productIds.size).toBe(10);
    expect(imageUrls.size).toBe(10);
    expect(imageJsonValues).toHaveLength(10);
    imageJsonValues.forEach((value) => expect(() => JSON.parse(value)).not.toThrow());
  });

  test('provides complete and payment-ready direct-flow scenarios', () => {
    const contractIds = new Set(
      [...seedSql.matchAll(/'((?:20000000-0000-4000-8000-0000000000)\d{2})'/g)]
        .map((match) => match[1])
    );

    expect(contractIds.size).toBe(11);
    expect(seedSql).toContain("N'direct_v2'");
    expect(seedSql).toMatch(/N'100_delivery'\s*,\s*0\s*,\s*-1\s*,\s*N'active'\s*,\s*N'shipping'/);
    expect(seedSql.match(/N'completed'\s*,\s*N'delivered'/g)).toHaveLength(2);
    expect(seedSql).toContain('INSERT dbo.ContractFeeTerms');
    expect(seedSql).toMatch(/INSERT\s+(?:INTO\s+)?dbo\.DirectGoodsPayments/i);
    expect(seedSql).toMatch(/INSERT\s+(?:INTO\s+)?dbo\.PlatformFeeLedgerEntries/i);
    expect(seedSql).toMatch(/INSERT\s+(?:INTO\s+)?dbo\.PartnerRatings/i);
    expect(seedSql).toContain("N'******2468', 0, N'disabled'");
    expect(seedSql).toContain("N'confirmed', N'farmer_manual'");
    expect(seedSql).toContain("N'PRE-DEMO-SMALL-001'");
    expect(seedSql).toContain('OutstandingAmount = 5250');
    expect(seedSql).toContain("COL_LENGTH('dbo.UserSettlementBankAccounts', 'VerificationStatus')");
    expect(seedSql.indexOf('COMMIT TRANSACTION')).toBeLessThan(
      seedSql.indexOf('Farmora demo seed completed')
    );
    expect(seedSql).not.toMatch(/INSERT\s+(?:INTO\s+)?dbo\.PlatformFeePayments/i);
  });

  test('ships the complete advertising schema and three active farmer campaigns', () => {
    const schemaSql = readWorkspaceFile('Preonic Database/01_Preonic_V2_CreateDatabase.sql');
    const campaignIds = new Set(
      [...seedSql.matchAll(/'((?:60000000-0000-4000-8000-0000000000)\d{2})'/g)]
        .map((match) => match[1])
    );

    expect(schemaSql).toContain('CREATE TABLE dbo.AdvertisementCampaigns');
    expect(schemaSql).toContain("'advertising_fee'");
    expect(campaignIds.size).toBe(3);
    expect(seedSql).toContain("N'/uploads/preonic-demo-banners/dragon-fruit-farmer.jpg'");
    expect(seedSql).toContain("N'/uploads/preonic-demo-banners/coffee-farmer.jpg'");
    expect(seedSql).toContain("N'/uploads/preonic-demo-banners/rice-farmer.jpg'");
    expect(seedSql).toContain("N'advertising_fee', N'debit'");
    expect(seedSql).toContain("N'farmer.binhthuan@preonic.vn'");
    expect(seedSql).toContain("N'farmer.daklak@preonic.vn'");
  });

  test('adds report and partner-rating indexes used by dashboard queries', () => {
    const schemaSql = readWorkspaceFile('Preonic Database/01_Preonic_V2_CreateDatabase.sql');
    expect(schemaSql).toContain('IX_Users_CreatedAt');
    expect(schemaSql).toContain('IX_Contracts_CreatedAt');
    expect(schemaSql).toContain('IX_Contracts_UnsignedExpiry');
    expect(schemaSql).toContain('IX_Reviews_Product_CreatedAt');
    expect(schemaSql).toContain('IX_PR_Reviewee_CreatedAt');
    expect(schemaSql).toContain('IX_PR_Reviewer_CreatedAt');
  });

  test('schema compatibility checks the actual ContractFeeTerms primary key', () => {
    const schemaCheck = readWorkspaceFile('be/src/config/schema-compatibility.ts');
    expect(schemaCheck).toContain('"ContractFeeTermsId"');
    expect(schemaCheck).not.toContain('"ContractFeeTermId"');
  });

  test('fresh schema persists bank verification evidence without exposing account numbers', () => {
    const schemaSql = readWorkspaceFile('Preonic Database/01_Preonic_V2_CreateDatabase.sql');
    expect(schemaSql).toContain('VerificationStatus');
    expect(schemaSql).toContain('VerifiedAccountHolder');
    expect(schemaSql).toContain('VerificationReference');
    expect(schemaSql).toMatch(/CHECK \(VerificationStatus IN \('pending_admin_review','awaiting_sepay_link','verified','rejected','failed'\)\)/);
    expect(schemaSql).toContain('AdminReviewedBy');
    expect(schemaSql).toContain('CK_UserSettlementBankAccounts_AdminReview');
    expect(schemaSql).toContain('CK_UserSettlementBankAccounts_DefaultVerified');
    expect(schemaSql).toMatch(/IsDefault = 0 OR \(\[Status\] = 'active' AND VerificationStatus = 'verified'\)/);
    expect(schemaSql).toMatch(/VerificationProvider IS NOT NULL/);
    expect(schemaSql).toContain('ProviderTransactionId');
    expect(schemaSql).toContain('UX_DirectGoodsPayments_ProviderTransaction');
    expect(schemaSql).toMatch(/ConfirmationMethod = 'provider_webhook' OR ConfirmedBy IS NOT NULL/);
  });
});
