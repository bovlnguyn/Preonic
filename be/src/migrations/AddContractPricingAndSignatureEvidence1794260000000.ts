import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddContractPricingAndSignatureEvidence1794260000000 implements MigrationInterface {
  name = 'AddContractPricingAndSignatureEvidence1794260000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      IF COL_LENGTH('dbo.Contracts','PricingMethod') IS NULL ALTER TABLE dbo.Contracts ADD PricingMethod NVARCHAR(20) NOT NULL CONSTRAINT DF_Contracts_PricingMethod DEFAULT 'fixed' WITH VALUES;
      IF COL_LENGTH('dbo.Contracts','FloorPrice') IS NULL ALTER TABLE dbo.Contracts ADD FloorPrice DECIMAL(18,2) NULL;
      IF COL_LENGTH('dbo.Contracts','CeilingPrice') IS NULL ALTER TABLE dbo.Contracts ADD CeilingPrice DECIMAL(18,2) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketPriceAtSigning') IS NULL ALTER TABLE dbo.Contracts ADD MarketPriceAtSigning DECIMAL(18,2) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketPriceAtDelivery') IS NULL ALTER TABLE dbo.Contracts ADD MarketPriceAtDelivery DECIMAL(18,2) NULL;
      IF COL_LENGTH('dbo.Contracts','FinalPricePerUnit') IS NULL ALTER TABLE dbo.Contracts ADD FinalPricePerUnit DECIMAL(18,2) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketSharePercentage') IS NULL ALTER TABLE dbo.Contracts ADD MarketSharePercentage DECIMAL(5,2) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketReferenceSource') IS NULL ALTER TABLE dbo.Contracts ADD MarketReferenceSource NVARCHAR(500) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketReferenceLocation') IS NULL ALTER TABLE dbo.Contracts ADD MarketReferenceLocation NVARCHAR(255) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketReferenceType') IS NULL ALTER TABLE dbo.Contracts ADD MarketReferenceType NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.Contracts','MarketAverageDays') IS NULL ALTER TABLE dbo.Contracts ADD MarketAverageDays INT NOT NULL CONSTRAINT DF_Contracts_MarketAverageDays DEFAULT 7 WITH VALUES;
      IF COL_LENGTH('dbo.Contracts','PriceIncludesTransport') IS NULL ALTER TABLE dbo.Contracts ADD PriceIncludesTransport BIT NOT NULL CONSTRAINT DF_Contracts_PriceIncludesTransport DEFAULT 0 WITH VALUES;
      IF COL_LENGTH('dbo.Contracts','PriceIncludesTax') IS NULL ALTER TABLE dbo.Contracts ADD PriceIncludesTax BIT NOT NULL CONSTRAINT DF_Contracts_PriceIncludesTax DEFAULT 0 WITH VALUES;
      IF COL_LENGTH('dbo.Contracts','PriceAdjustmentNotes') IS NULL ALTER TABLE dbo.Contracts ADD PriceAdjustmentNotes NVARCHAR(MAX) NULL;
      IF COL_LENGTH('dbo.Contracts','QualityRequirements') IS NULL ALTER TABLE dbo.Contracts ADD QualityRequirements NVARCHAR(MAX) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerBusinessName') IS NULL ALTER TABLE dbo.Contracts ADD FarmerBusinessName NVARCHAR(255) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseBusinessName') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseBusinessName NVARCHAR(255) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerTaxCode') IS NULL ALTER TABLE dbo.Contracts ADD FarmerTaxCode NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseTaxCode') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseTaxCode NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerEmail') IS NULL ALTER TABLE dbo.Contracts ADD FarmerEmail NVARCHAR(255) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseEmail') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseEmail NVARCHAR(255) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerPhone') IS NULL ALTER TABLE dbo.Contracts ADD FarmerPhone NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterprisePhone') IS NULL ALTER TABLE dbo.Contracts ADD EnterprisePhone NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerAddress') IS NULL ALTER TABLE dbo.Contracts ADD FarmerAddress NVARCHAR(500) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseAddress') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseAddress NVARCHAR(500) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerSignedAt') IS NULL ALTER TABLE dbo.Contracts ADD FarmerSignedAt DATETIME2 NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseSignedAt') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseSignedAt DATETIME2 NULL;
      IF COL_LENGTH('dbo.Contracts','ContractSnapshotHash') IS NULL ALTER TABLE dbo.Contracts ADD ContractSnapshotHash NVARCHAR(64) NULL;
      IF COL_LENGTH('dbo.Contracts','SignatureVersion') IS NULL ALTER TABLE dbo.Contracts ADD SignatureVersion NVARCHAR(20) NOT NULL CONSTRAINT DF_Contracts_SignatureVersion DEFAULT 'farmora-v1' WITH VALUES;
      IF COL_LENGTH('dbo.Contracts','FarmerSignatureIp') IS NULL ALTER TABLE dbo.Contracts ADD FarmerSignatureIp NVARCHAR(64) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseSignatureIp') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseSignatureIp NVARCHAR(64) NULL;
      IF COL_LENGTH('dbo.Contracts','FarmerSignatureUserAgent') IS NULL ALTER TABLE dbo.Contracts ADD FarmerSignatureUserAgent NVARCHAR(500) NULL;
      IF COL_LENGTH('dbo.Contracts','EnterpriseSignatureUserAgent') IS NULL ALTER TABLE dbo.Contracts ADD EnterpriseSignatureUserAgent NVARCHAR(500) NULL;
    `);

    // SQL Server must compile the constraint after the new column exists.
    await queryRunner.query(`
      IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_Contracts_PricingMethod' AND parent_object_id=OBJECT_ID('dbo.Contracts'))
        ALTER TABLE dbo.Contracts WITH CHECK ADD CONSTRAINT CK_Contracts_PricingMethod CHECK (PricingMethod IN ('fixed','market','flexible'));
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Không tự động xóa dữ liệu hợp đồng và bằng chứng ký khi rollback.
  }
}
