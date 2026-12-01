import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FiArrowLeft, FiArrowRight, FiCheckCircle,
  FiShield, FiCheck, FiAlertTriangle, FiX, FiDownload, FiTrendingUp
} from 'react-icons/fi';
import { useAuth } from '../../../contexts/AuthContext';
import enterpriseService from '../../../services/enterprise.service';
import productService from '../../../services/product.service';
import { COMPANY } from '../../../constants';
import ContractFlow from '../../ContractFlow/ContractFlow';
import ContractDocument, { PRICING_METHOD_LABELS } from '../../ContractDocument/ContractDocument';
import { downloadContractPdf } from '../../../utils/contractPdf';
import SectionHeader from '../components/SectionHeader';
import './EnterpriseCreateContract.css';

// ── Hằng số ───────────────────────────────────────────────
const STEPS = [
  { key: 'propose',      label: 'Đề xuất' },
  { key: 'review',       label: 'Xem xét' },
  { key: 'data_check',   label: 'Kiểm tra dữ liệu' },
  { key: 'sign',         label: 'Tạo hợp đồng' },
  { key: 'done',         label: 'Đã tạo' },
];

const PAYMENT_TERMS = [
  { value: '50_50',         label: '50% khi hợp đồng có hiệu lực — 50% sau khi nhận hàng' },
  { value: '30_70',         label: '30% khi hợp đồng có hiệu lực — 70% sau khi nhận hàng' },
  { value: '100_delivery',  label: '100% khi nhận hàng' },
  { value: '100_upfront',   label: '100% trả trước' },
  { value: 'custom',        label: 'Khác (tùy chỉnh)' },
];

const UNITS = ['kg', 'tạ', 'tấn'];
const PRICING_METHODS = [
  { value: 'fixed', label: 'Giá cố định', desc: 'Đơn giá không đổi trong suốt hợp đồng.' },
  { value: 'market', label: 'Theo thị trường', desc: 'Chốt theo nguồn giá tham chiếu tại kỳ giao.' },
  { value: 'flexible', label: 'Sàn – trần', desc: 'Chia sẻ biến động nhưng vẫn bảo vệ hai bên.' },
];

const fmtMoney = (n) =>
  Number(n || 0).toLocaleString('vi-VN') + 'đ';

// Giá trị cho <input type="date"> phải dùng ngày local của trình duyệt.
// toISOString() dùng UTC và có thể lùi 1 ngày trong khoảng 00:00-06:59 ở Việt Nam.
const toLocalDateInputValue = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 10);
};

const getPaymentScheduleLabel = (paymentTerms, customFirstPayment, customOnDelivery) => {
  if (paymentTerms === '50_50')        return '50% khi hợp đồng có hiệu lực / 50% sau khi nhận hàng';
  if (paymentTerms === '30_70')        return '30% khi hợp đồng có hiệu lực / 70% sau khi nhận hàng';
  if (paymentTerms === '100_delivery') return '100% khi nhận hàng';
  if (paymentTerms === '100_upfront')  return '100% trả trước';
  if (paymentTerms === 'custom')       return `${customFirstPayment}% khi hợp đồng có hiệu lực / ${customOnDelivery}% sau khi nhận hàng`;
  return '';
};

// ── Terms Modal ────────────────────────────────────────────
function TermsModal({ type, onClose, onAgree }) {
  return (
    <div className="ecc-modal-overlay" onClick={onClose}>
      <div className="ecc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ecc-modal__header">
          <h3>{type === 'contract' ? 'Điều khoản Hợp đồng Bao tiêu' : 'Điều khoản Dịch vụ Farmora'}</h3>
          <button className="ecc-modal__close" onClick={onClose}><FiX /></button>
        </div>
        <div className="ecc-modal__body">
          {type === 'contract' ? (
            <>
              <h4>1. Phạm vi hợp đồng</h4>
              <p>Hợp đồng bao tiêu nông sản này được ký kết giữa Bên bán (Nông dân/HTX) và Bên mua (Doanh nghiệp) thông qua nền tảng trung gian Farmora. Hợp đồng có hiệu lực kể từ thời điểm cả hai bên hoàn tất ký điện tử.</p>
              <h4>2. Cam kết của Bên bán</h4>
              <p>Bên bán cam kết cung cấp nông sản đúng chủng loại, khối lượng, chất lượng và thời gian giao hàng đã thỏa thuận. Tiêu chuẩn cụ thể được ghi tại hợp đồng và hồ sơ mùa vụ.</p>
              <h4>3. Cam kết của Bên mua</h4>
              <p>Bên mua cam kết chuyển đúng số tiền, đúng hạn và đúng mã thanh toán vào tài khoản ngân hàng do Bên bán đăng ký trên Farmora.</p>
              <h4>4. Cơ chế thanh toán trực tiếp</h4>
              <p>Farmora tạo mã chuyển khoản và mã QR theo từng đợt thanh toán. Tiền hàng được chuyển trực tiếp từ Bên mua sang Bên bán; Farmora không nhận, giữ hoặc luân chuyển tiền hàng.</p>
              <h4>5. Vi phạm và bồi thường</h4>
              <p>Phạt vi phạm, nếu có thỏa thuận áp dụng, không vượt quá 8% giá trị phần nghĩa vụ bị vi phạm. Bồi thường thiệt hại thực tế được xác định riêng theo chứng cứ, quan hệ nhân quả và nghĩa vụ hạn chế tổn thất.</p>
              <h4>6. Tranh chấp</h4>
              <p>Farmora hỗ trợ lưu giữ chứng cứ, tiếp nhận thông tin và giúp hai bên đối chiếu trong thời hạn thương lượng 15 ngày. Nếu không đạt được thỏa thuận, mỗi bên có quyền yêu cầu Tòa án có thẩm quyền giải quyết, trừ khi hai bên có thỏa thuận trọng tài riêng bằng văn bản.</p>
            </>
          ) : (
            <>
              <h4>1. Phí dịch vụ nền tảng</h4>
              <p>Phí hiện hành là <strong>{COMPANY.BUYER_SERVICE_FEE_RATE}% đối với doanh nghiệp</strong> và <strong>{COMPANY.SELLER_SERVICE_FEE_RATE}% đối với nông dân</strong>, được ghi nhận riêng theo khoản tiền hàng đã xác nhận.</p>
              <h4>2. Những gì bạn nhận được</h4>
              <ul>
                <li>Mã thanh toán và QR riêng cho từng đợt chuyển tiền hàng.</li>
                <li>Xác minh đối tác: Farmora xác minh danh tính cả hai bên.</li>
                <li>Lưu nội dung, mã băm và dấu vết xác nhận điện tử để có thể truy cập, đối chiếu khi cần.</li>
                <li>Hỗ trợ đối chiếu dữ liệu và thương lượng tranh chấp trong 15 ngày làm việc.</li>
                <li>Tiếp nhận yêu cầu hỗ trợ qua biểu mẫu, email và hotline công bố trên hệ thống.</li>
              </ul>
              <h4>3. Thời điểm thu phí</h4>
              <p>Phí phát sinh sau khi nông dân xác nhận nhận tiền. Người dùng có thể thanh toán ngay hoặc đối soát theo bảng kê tháng.</p>
            </>
          )}
        </div>
        <div className="ecc-modal__footer">
          <button className="ecc-btn ecc-btn--primary" onClick={onAgree}>Tôi đã đọc và đồng ý</button>
          <button className="ecc-btn ecc-btn--outline" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────
export default function EnterpriseCreateContract() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const productId = searchParams.get('product');

  // ── State ──────────────────────────────────────────────
  const [step, setStep]           = useState(0);
  const [loading, setLoading]     = useState(false);
  const [errors, setErrors]       = useState({});
  const [contractCode]            = useState(enterpriseService.generateContractCode);
  const [createdContract, setCreatedContract] = useState(null);
  const [showTermsModal, setShowTermsModal]   = useState(null); // 'contract' | 'service'
  const [agreed, setAgreed]       = useState({ terms: false, preon: false });
  const [showInsurance, setShowInsurance]     = useState(false);
  const [productCoverageRate, setProductCoverageRate] = useState(null);
  const contractDocumentRef = useRef(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [form, setForm] = useState({
    productName:    '',
    farmerName:     '',
    enterpriseName: user?.fullName || '',
    quantity:       '',
    unit:           'kg',
    pricePerUnit:   '',
    pricingMethod:  'fixed',
    floorPrice:     '',
    ceilingPrice:   '',
    marketPriceAtSigning: '',
    marketPriceAtDelivery: '',
    marketSharePercentage: '50',
    marketReferenceSource: '',
    marketReferenceLocation: '',
    marketReferenceType: 'wholesale',
    marketAverageDays: '7',
    priceIncludesTransport: false,
    priceIncludesTax: false,
    priceAdjustmentNotes: '',
    qualityRequirements: '',
    deliveryDate:   '',
    deliveryAddress: '',
    paymentTerms:   '50_50',
    customFirstPayment: '',
    customOnDelivery: '',
    notes:          '',
  });

  const [insurance, setInsurance] = useState({
    insuranceCompany: '',
    policyNumber:     '',
    insuredValue:     '',
    coveredEvents:    'both',
    validFrom:        '',
    validTo:          '',
    riskSharingTerms: '',
  });

  // Tự điền nếu có productId
  useEffect(() => {
    if (!productId) return;
    productService.getProductById(productId)
      .then(data => {
        const p = data?.data?.product || data?.data || data;
        if (!p) return;
        const matchedUnit = UNITS.find(
          u => u.normalize('NFC') === String(p.unit || '').normalize('NFC')
        );
        // Gia san pham (priceMin) duoc luu theo p.priceUnit (co the la ta/tan),
        // quy doi ve VND/kg vi form nhap gia luon la don gia theo kg.
        const priceUnitFactor = enterpriseService.UNIT_TO_KG[p.priceUnit || p.unit] || 1;
        const pricePerKg = p.priceMin ? p.priceMin / priceUnitFactor : null;
        setProductCoverageRate(Number.isFinite(Number(p.coverageRate)) ? Number(p.coverageRate) : 50);
        setForm(prev => ({
          ...prev,
          productName:  p.name || prev.productName,
          farmerName:   p.sellerName || prev.farmerName,
          unit:         matchedUnit || prev.unit,
          pricePerUnit: pricePerKg != null ? String(pricePerKg) : prev.pricePerUnit,
        }));
      })
      .catch(() => {});
  }, [productId]);

  // ── Computed ───────────────────────────────────────────
  const { totalValue, unitFactor } = enterpriseService.calculateContractTotals(form);
  const simulatedPricePerKg = useMemo(() => {
    const base = Number(form.pricePerUnit);
    const deliveryMarket = Number(form.marketPriceAtDelivery);
    if (!Number.isFinite(base) || base <= 0) return 0;
    if (form.pricingMethod === 'fixed' || !Number.isFinite(deliveryMarket) || deliveryMarket <= 0) return base;
    if (form.pricingMethod === 'market') return deliveryMarket;
    const signingMarket = Number(form.marketPriceAtSigning);
    const share = Number(form.marketSharePercentage) / 100;
    const floor = Number(form.floorPrice);
    const ceiling = Number(form.ceilingPrice);
    const provisional = base + share * (deliveryMarket - signingMarket);
    return Math.min(ceiling || provisional, Math.max(floor || provisional, provisional));
  }, [form]);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDeliveryDate = toLocalDateInputValue(tomorrow);

  const customPaymentScheduleValid = () => {
    const d = parseFloat(form.customFirstPayment);
    const r = parseFloat(form.customOnDelivery);
    return !isNaN(d) && !isNaN(r) && d >= 0 && d <= 100 && r >= 0 && r <= 100 && Math.abs(d + r - 100) < 0.01;
  };

  // ── Validate step 0 ────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!form.productName.trim())  e.productName  = 'Vui lòng nhập tên sản phẩm.';
    if (!form.farmerName.trim())   e.farmerName   = 'Vui lòng nhập tên nông dân cung cấp.';
    if (!form.quantity || parseFloat(form.quantity) <= 0)
      e.quantity = 'Số lượng phải lớn hơn 0.';
    if (!form.pricePerUnit || parseFloat(form.pricePerUnit) <= 0)
      e.pricePerUnit = 'Giá phải lớn hơn 0.';
    if (form.pricingMethod !== 'fixed') {
      if (!form.marketPriceAtSigning || Number(form.marketPriceAtSigning) <= 0) e.marketPriceAtSigning = 'Vui lòng nhập giá tham chiếu lúc ký.';
      if (!form.marketReferenceSource.trim()) e.marketReferenceSource = 'Vui lòng ghi rõ nguồn giá tham chiếu.';
      if (!form.marketReferenceLocation.trim()) e.marketReferenceLocation = 'Vui lòng ghi rõ khu vực tham chiếu.';
      const days = Number(form.marketAverageDays);
      if (!Number.isInteger(days) || days < 1 || days > 30) e.marketAverageDays = 'Chọn từ 1 đến 30 ngày.';
    }
    if (form.pricingMethod === 'flexible') {
      const floor = Number(form.floorPrice);
      const ceiling = Number(form.ceilingPrice);
      const base = Number(form.pricePerUnit);
      if (!floor || floor <= 0) e.floorPrice = 'Giá sàn phải lớn hơn 0.';
      if (!ceiling || ceiling <= 0) e.ceilingPrice = 'Giá trần phải lớn hơn 0.';
      if (floor > ceiling) e.ceilingPrice = 'Giá trần phải lớn hơn hoặc bằng giá sàn.';
      if (base < floor || base > ceiling) e.pricePerUnit = 'Giá cơ sở phải nằm trong khoảng sàn – trần.';
      const share = Number(form.marketSharePercentage);
      if (!Number.isFinite(share) || share < 0 || share > 100) e.marketSharePercentage = 'Tỷ lệ phải từ 0 đến 100%.';
    }
    if (form.pricingMethod !== 'fixed' && form.paymentTerms !== '100_delivery') {
      e.paymentTerms = 'Cơ chế giá biến động được thanh toán 100% sau khi nhận hàng để chốt đúng đơn giá cuối.';
    }
    if (!form.deliveryDate)
      e.deliveryDate = 'Vui lòng chọn ngày giao hàng.';
    else if (form.deliveryDate < minDeliveryDate)
      e.deliveryDate = 'Ngày giao hàng phải sau ngày hôm nay.';
    if (!form.deliveryAddress.trim())
      e.deliveryAddress = 'Vui lòng nhập địa chỉ giao hàng.';
    if (form.paymentTerms === 'custom' && !customPaymentScheduleValid())
      e.customFirstPayment = 'Tổng tỷ lệ hai đợt thanh toán phải bằng 100%.';

    if (showInsurance) {
      if (!insurance.insuranceCompany.trim())
        e.insuranceCompany = 'Vui lòng nhập tên công ty bảo hiểm.';
      if (!insurance.policyNumber.trim())
        e.policyNumber = 'Vui lòng nhập số hợp đồng bảo hiểm.';

      const insuredValueStr = String(insurance.insuredValue).trim();
      if (!insuredValueStr)
        e.insuredValue = 'Vui lòng nhập giá trị được bảo hiểm.';
      else if (!/^\d+(\.\d+)?$/.test(insuredValueStr))
        e.insuredValue = 'Giá trị được bảo hiểm phải là số và không được là số âm.';

      if (!insurance.coveredEvents)
        e.coveredEvents = 'Vui lòng chọn sự kiện được bảo hiểm.';

      if (!insurance.validFrom)
        e.validFrom = 'Vui lòng chọn ngày hiệu lực từ.';
      if (!insurance.validTo)
        e.validTo = 'Vui lòng chọn ngày hiệu lực đến.';
      else if (insurance.validFrom && insurance.validTo < insurance.validFrom)
        e.validTo = 'Ngày hiệu lực đến không được trước ngày hiệu lực từ.';
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Handlers ───────────────────────────────────────────
  const setField = (k, v) => {
    setForm(prev => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors(prev => ({ ...prev, [k]: '' }));
  };

  const setInsField = (k, v) => {
    setInsurance(prev => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors(prev => ({ ...prev, [k]: '' }));
  };

  const handlePricingMethodChange = (pricingMethod) => {
    setForm(prev => ({
      ...prev,
      pricingMethod,
      paymentTerms: pricingMethod === 'fixed' ? prev.paymentTerms : '100_delivery',
      customFirstPayment: pricingMethod === 'fixed' ? prev.customFirstPayment : '',
      customOnDelivery: pricingMethod === 'fixed' ? prev.customOnDelivery : '',
    }));
    setErrors(prev => ({ ...prev, pricingMethod: '', paymentTerms: '' }));
  };

  const handleCustomPaymentSchedule = (val, field) => {
    const num = val === '' ? '' : String(Math.min(100, Math.max(0, Number(val))));
    if (field === 'first') {
      setField('customFirstPayment', num);
      if (num !== '') setField('customOnDelivery', String(100 - Number(num)));
    } else {
      setField('customOnDelivery', num);
      if (num !== '') setField('customFirstPayment', String(100 - Number(num)));
    }
  };

  const handleNext = () => {
    if (step === 0 && !validate()) return;
    if (step < STEPS.length - 1) setStep(s => s + 1);
  };

  const handleBack = () => { if (step > 0) setStep(s => s - 1); };

  const handleSubmitProposal = async () => {
    setLoading(true);
    try {
      const firstPaymentPct = enterpriseService.resolveFirstPaymentPercentage(form.paymentTerms, form.customFirstPayment);

      const payload = {
        contractCode,
        productName:       form.productName,
        farmerName:        form.farmerName,
        enterpriseName:    form.enterpriseName || user?.fullName,
        quantity:          parseFloat(form.quantity),
        unit:              form.unit,
        // form.pricePerUnit luon la VND/kg; quy doi ve don gia theo don vi da chon (form.unit)
        // vi backend tinh totalValue = quantity * pricePerUnit ma khong tu quy doi don vi.
        pricePerUnit:      parseFloat(form.pricePerUnit) * unitFactor,
        pricingMethod:     form.pricingMethod,
        floorPrice:        form.pricingMethod === 'flexible' ? parseFloat(form.floorPrice) * unitFactor : undefined,
        ceilingPrice:      form.pricingMethod === 'flexible' ? parseFloat(form.ceilingPrice) * unitFactor : undefined,
        marketPriceAtSigning: form.pricingMethod !== 'fixed' ? parseFloat(form.marketPriceAtSigning) * unitFactor : undefined,
        marketSharePercentage: form.pricingMethod === 'flexible' ? parseFloat(form.marketSharePercentage) : undefined,
        marketReferenceSource: form.pricingMethod !== 'fixed' ? form.marketReferenceSource.trim() : undefined,
        marketReferenceLocation: form.pricingMethod !== 'fixed' ? form.marketReferenceLocation.trim() : undefined,
        marketReferenceType: form.pricingMethod !== 'fixed' ? form.marketReferenceType : undefined,
        marketAverageDays: parseInt(form.marketAverageDays, 10) || 7,
        priceIncludesTransport: form.priceIncludesTransport,
        priceIncludesTax: form.priceIncludesTax,
        priceAdjustmentNotes: form.priceAdjustmentNotes.trim(),
        qualityRequirements: form.qualityRequirements.trim(),
        deliveryDate:      form.deliveryDate,
        deliveryAddress:   form.deliveryAddress,
        paymentTerms:      form.paymentTerms,
        notes:             form.notes.trim(),
        // Tên field backend được giữ tạm để tương thích schema; giá trị này là
        // tỷ lệ đợt chuyển khoản đầu tiên.
        firstPaymentPercentage: firstPaymentPct,
        totalValue,
        productId:         productId || undefined,
      };

      if (showInsurance && insurance.insuranceCompany) {
        payload.insuranceEnterprise = {
          insuranceCompany: insurance.insuranceCompany,
          policyNumber:     insurance.policyNumber,
          insuredValue:     parseFloat(insurance.insuredValue) || 0,
          coveredEvents:    insurance.coveredEvents,
          validFrom:        insurance.validFrom,
          validTo:          insurance.validTo,
          riskSharingTerms: insurance.riskSharingTerms,
        };
      }

      const result = await enterpriseService.proposeContract(payload);
      const contract = result.data?.contract || result.data;
      setCreatedContract(contract);

      setStep(4);
    } catch (err) {
      setErrors({ submit: err?.message || 'Tạo hợp đồng thất bại, vui lòng thử lại.' });
    } finally {
      setLoading(false);
    }
  };

  const canSign = agreed.terms && agreed.preon;
  const contractPreview = useMemo(() => ({
    ...form,
    contractCode,
    pricePerUnit: Number(form.pricePerUnit || 0) * unitFactor,
    floorPrice: Number(form.floorPrice || 0) * unitFactor,
    ceilingPrice: Number(form.ceilingPrice || 0) * unitFactor,
    marketPriceAtSigning: Number(form.marketPriceAtSigning || 0) * unitFactor,
    totalValue,
    paymentScheduleLabel: getPaymentScheduleLabel(form.paymentTerms, form.customFirstPayment, form.customOnDelivery),
    farmerName: form.farmerName,
    enterpriseName: form.enterpriseName || user?.fullName,
  }), [form, contractCode, totalValue, unitFactor, user?.fullName]);

  const handleDownloadPreview = async () => {
    setExportingPdf(true);
    try {
      await downloadContractPdf(contractDocumentRef.current, `${contractCode}-xem-truoc`);
    } catch (error) {
      setErrors(prev => ({ ...prev, submit: error?.message || 'Không thể tạo tệp PDF.' }));
    } finally {
      setExportingPdf(false);
    }
  };

  // ── Render ─────────────────────────────────────────────
  return (
    <div className="ecc-page">
      <div className="ent-page-top-actions ecc-page__top">
        <button type="button" className="ent-back-button" onClick={() => navigate(-1)}>
          <FiArrowLeft size={16} /> Quay lại
        </button>
      </div>

      <SectionHeader
        breadcrumb={{
          items: [
            { label: 'Hợp đồng', to: '/enterprise/contracts' },
            { label: 'Tạo hợp đồng' },
          ],
        }}
        eyebrow="Hợp đồng mới"
        title="Tạo hợp đồng bao tiêu nông sản"
        desc="Hoàn thiện điều khoản, kiểm tra thông tin và gửi đề xuất hợp đồng cho nông dân qua Farmora."
      />

      <div className="ecc-flow-shell">
        <ContractFlow steps={STEPS} currentIndex={step} />
      </div>

      <div className="ecc-body">

        {/* ── BƯỚC 0: Thông tin hợp đồng ── */}
        {step === 0 && (
          <div className="ecc-card">
            <h3 className="ecc-card__title">Thông tin hợp đồng</h3>

            <div className="ecc-row">
              <div className="ecc-field">
                <label>Sản phẩm <span className="ecc-req">*</span></label>
                <input
                  className={errors.productName ? 'ecc-input ecc-input--error' : 'ecc-input'}
                  value={form.productName}
                  onChange={e => setField('productName', e.target.value)}
                  placeholder="VD: Thanh Long Ruột Đỏ"
                />
                {errors.productName && <span className="ecc-err">{errors.productName}</span>}
              </div>

              <div className="ecc-field">
                <label>Số lượng <span className="ecc-req">*</span></label>
                <div className="ecc-input-group">
                  <input
                    className={errors.quantity ? 'ecc-input ecc-input--error' : 'ecc-input'}
                    type="number" min="0.01" step="0.01"
                    value={form.quantity}
                    onChange={e => setField('quantity', e.target.value)}
                    placeholder="VD: 5"
                  />
                  <select className="ecc-select" value={form.unit} onChange={e => setField('unit', e.target.value)}>
                    {UNITS.map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
                {errors.quantity && <span className="ecc-err">{errors.quantity}</span>}
                {productCoverageRate != null && (
                  <span className="ecc-note">
                    Farmer mong muốn mức bao tiêu tối thiểu <strong>{productCoverageRate}%</strong> sản lượng.
                  </span>
                )}
              </div>
            </div>

            <section className="ecc-pricing-section">
              <div className="ecc-subhead">
                <span><FiTrendingUp /> Cơ chế giá</span>
                <p>Chọn cách xác định đơn giá trước khi nhập các mốc tham chiếu.</p>
              </div>
              <div className="ecc-pricing-methods">
                {PRICING_METHODS.map((method) => (
                  <button
                    type="button"
                    key={method.value}
                    className={form.pricingMethod === method.value ? 'ecc-pricing-method is-active' : 'ecc-pricing-method'}
                    onClick={() => handlePricingMethodChange(method.value)}
                  >
                    <strong>{method.label}</strong>
                    <span>{method.desc}</span>
                  </button>
                ))}
              </div>
            </section>

            <div className="ecc-row">
              <div className="ecc-field">
                <label>{form.pricingMethod === 'fixed' ? 'Đơn giá' : 'Giá cơ sở'} mỗi kg (VND) <span className="ecc-req">*</span></label>
                <input
                  className={errors.pricePerUnit ? 'ecc-input ecc-input--error' : 'ecc-input'}
                  type="number" min="0"
                  value={form.pricePerUnit}
                  onChange={e => setField('pricePerUnit', e.target.value)}
                  placeholder="VD: 15000"
                />
                {errors.pricePerUnit && <span className="ecc-err">{errors.pricePerUnit}</span>}
                {totalValue > 0 && (
                  <span className="ecc-note">Tổng giá trị: <strong>{fmtMoney(totalValue)}</strong></span>
                )}
              </div>

              <div className="ecc-field">
                <label>Ngày giao hàng <span className="ecc-req">*</span></label>
                <input
                  className={errors.deliveryDate ? 'ecc-input ecc-input--error' : 'ecc-input'}
                  type="date"
                  min={minDeliveryDate}
                  value={form.deliveryDate}
                  onChange={e => setField('deliveryDate', e.target.value)}
                />
                {errors.deliveryDate && <span className="ecc-err">{errors.deliveryDate}</span>}
              </div>
            </div>

            {form.pricingMethod !== 'fixed' && (
              <section className="ecc-market-box">
                <div className="ecc-row">
                  <div className="ecc-field">
                    <label>Giá thị trường lúc ký (VND/kg) <span className="ecc-req">*</span></label>
                    <input className={errors.marketPriceAtSigning ? 'ecc-input ecc-input--error' : 'ecc-input'} type="number" min="1"
                      value={form.marketPriceAtSigning} onChange={e => setField('marketPriceAtSigning', e.target.value)} placeholder="VD: 18000" />
                    {errors.marketPriceAtSigning && <span className="ecc-err">{errors.marketPriceAtSigning}</span>}
                  </div>
                  <div className="ecc-field">
                    <label>Giá thị trường giả định lúc giao</label>
                    <input className="ecc-input" type="number" min="1" value={form.marketPriceAtDelivery}
                      onChange={e => setField('marketPriceAtDelivery', e.target.value)} placeholder="Dùng để mô phỏng, không lưu vào hợp đồng" />
                  </div>
                </div>

                {form.pricingMethod === 'flexible' && (
                  <>
                    <div className="ecc-row ecc-row--three">
                      <div className="ecc-field">
                        <label>Giá sàn (VND/kg) <span className="ecc-req">*</span></label>
                        <input className={errors.floorPrice ? 'ecc-input ecc-input--error' : 'ecc-input'} type="number" min="1" value={form.floorPrice} onChange={e => setField('floorPrice', e.target.value)} />
                        {errors.floorPrice && <span className="ecc-err">{errors.floorPrice}</span>}
                      </div>
                      <div className="ecc-field">
                        <label>Giá trần (VND/kg) <span className="ecc-req">*</span></label>
                        <input className={errors.ceilingPrice ? 'ecc-input ecc-input--error' : 'ecc-input'} type="number" min="1" value={form.ceilingPrice} onChange={e => setField('ceilingPrice', e.target.value)} />
                        {errors.ceilingPrice && <span className="ecc-err">{errors.ceilingPrice}</span>}
                      </div>
                      <div className="ecc-field">
                        <label>Tỷ lệ chia sẻ biến động (%)</label>
                        <input className={errors.marketSharePercentage ? 'ecc-input ecc-input--error' : 'ecc-input'} type="number" min="0" max="100" value={form.marketSharePercentage} onChange={e => setField('marketSharePercentage', e.target.value)} />
                        {errors.marketSharePercentage && <span className="ecc-err">{errors.marketSharePercentage}</span>}
                      </div>
                    </div>
                    <div className="ecc-formula">
                      <span>Giá mô phỏng sau sàn–trần</span>
                      <strong>{fmtMoney(simulatedPricePerKg)}/kg</strong>
                      <small>Giá cơ sở + tỷ lệ chia sẻ × (giá lúc giao − giá lúc ký), sau đó chặn trong khoảng sàn–trần.</small>
                    </div>
                  </>
                )}

                {form.pricingMethod === 'market' && form.marketPriceAtDelivery && (
                  <div className="ecc-formula"><span>Giá mô phỏng tại kỳ giao</span><strong>{fmtMoney(simulatedPricePerKg)}/kg</strong></div>
                )}

                <div className="ecc-row">
                  <div className="ecc-field">
                    <label>Nguồn tham chiếu <span className="ecc-req">*</span></label>
                    <input className={errors.marketReferenceSource ? 'ecc-input ecc-input--error' : 'ecc-input'} value={form.marketReferenceSource}
                      onChange={e => setField('marketReferenceSource', e.target.value)} placeholder="VD: Sở Công Thương, chợ đầu mối và báo giá đối tác" />
                    {errors.marketReferenceSource && <span className="ecc-err">{errors.marketReferenceSource}</span>}
                  </div>
                  <div className="ecc-field">
                    <label>Khu vực/điểm giá <span className="ecc-req">*</span></label>
                    <input className={errors.marketReferenceLocation ? 'ecc-input ecc-input--error' : 'ecc-input'} value={form.marketReferenceLocation}
                      onChange={e => setField('marketReferenceLocation', e.target.value)} placeholder="VD: Chợ đầu mối Thủ Đức, TP.HCM" />
                    {errors.marketReferenceLocation && <span className="ecc-err">{errors.marketReferenceLocation}</span>}
                  </div>
                </div>
                <div className="ecc-row ecc-row--three">
                  <div className="ecc-field"><label>Loại giá</label><select className="ecc-select" value={form.marketReferenceType} onChange={e => setField('marketReferenceType', e.target.value)}><option value="wholesale">Bán sỉ</option><option value="retail">Bán lẻ</option></select></div>
                  <div className="ecc-field"><label>Số ngày bình quân</label><input className={errors.marketAverageDays ? 'ecc-input ecc-input--error' : 'ecc-input'} type="number" min="1" max="30" value={form.marketAverageDays} onChange={e => setField('marketAverageDays', e.target.value)} />{errors.marketAverageDays && <span className="ecc-err">{errors.marketAverageDays}</span>}</div>
                  <div className="ecc-price-inclusions">
                    <label><input type="checkbox" checked={form.priceIncludesTransport} onChange={e => setField('priceIncludesTransport', e.target.checked)} /> Gồm vận chuyển</label>
                    <label><input type="checkbox" checked={form.priceIncludesTax} onChange={e => setField('priceIncludesTax', e.target.checked)} /> Gồm thuế</label>
                  </div>
                </div>
                <div className="ecc-field"><label>Quy tắc dự phòng khi thiếu dữ liệu giá</label><textarea className="ecc-textarea" rows={2} value={form.priceAdjustmentNotes} onChange={e => setField('priceAdjustmentNotes', e.target.value)} placeholder="VD: Lấy trung vị của 2 nguồn còn lại; nếu thiếu toàn bộ thì giữ giá cơ sở và lập phụ lục." /></div>
              </section>
            )}

            <div className="ecc-field ecc-field--full">
              <label>Địa chỉ giao hàng <span className="ecc-req">*</span></label>
              <input
                className={errors.deliveryAddress ? 'ecc-input ecc-input--error' : 'ecc-input'}
                value={form.deliveryAddress}
                onChange={e => setField('deliveryAddress', e.target.value)}
                placeholder="VD: Kho số 12, KCN Tân Bình, Quận Tân Bình, TP.HCM"
              />
              {errors.deliveryAddress && <span className="ecc-err">{errors.deliveryAddress}</span>}
            </div>

            <div className="ecc-row">
              <div className="ecc-field">
                <label>Lịch thanh toán trực tiếp</label>
                <select className="ecc-select ecc-select--full"
                  value={form.paymentTerms}
                  disabled={form.pricingMethod !== 'fixed'}
                  onChange={e => { setField('paymentTerms', e.target.value); setField('customFirstPayment', ''); setField('customOnDelivery', ''); }}
                >
                  {PAYMENT_TERMS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
                {form.pricingMethod !== 'fixed' && (
                  <span className="ecc-note">Giá chỉ được chốt khi nhận hàng, vì vậy khoản thanh toán được tạo sau khi nhập giá thị trường kỳ giao.</span>
                )}
                {errors.paymentTerms && <span className="ecc-err">{errors.paymentTerms}</span>}

                {form.paymentTerms === 'custom' && (
                  <div className="ecc-custom-payment">
                    <div className="ecc-row">
                      <div className="ecc-field">
                        <label>Khi hợp đồng có hiệu lực (%)</label>
                        <input className="ecc-input" type="number" min="0" max="100"
                          value={form.customFirstPayment}
                          onChange={e => handleCustomPaymentSchedule(e.target.value, 'first')}
                          placeholder="VD: 40"
                        />
                      </div>
                      <div className="ecc-field">
                        <label>Khi nhận hàng (%)</label>
                        <input className="ecc-input" type="number" min="0" max="100"
                          value={form.customOnDelivery}
                          onChange={e => handleCustomPaymentSchedule(e.target.value, 'delivery')}
                          placeholder="VD: 60"
                        />
                      </div>
                    </div>
                    {errors.customFirstPayment && <span className="ecc-err">{errors.customFirstPayment}</span>}
                    {customPaymentScheduleValid() && (
                      <span className="ecc-ok">✓ {form.customFirstPayment}% khi hợp đồng có hiệu lực — {form.customOnDelivery}% sau khi nhận hàng</span>
                    )}
                  </div>
                )}
              </div>

              <div className="ecc-field">
                <label>Nông dân cung cấp <span className="ecc-req">*</span></label>
                <input
                  className={errors.farmerName ? 'ecc-input ecc-input--error' : 'ecc-input'}
                  value={form.farmerName}
                  onChange={e => setField('farmerName', e.target.value)}
                  placeholder="Tên nông dân / HTX"
                />
                {errors.farmerName && <span className="ecc-err">{errors.farmerName}</span>}
              </div>
            </div>

            <div className="ecc-field ecc-field--full">
              <label>Tiêu chuẩn chất lượng và kiểm nhận</label>
              <textarea className="ecc-textarea" rows={3}
                value={form.qualityRequirements}
                onChange={e => setField('qualityRequirements', e.target.value)}
                placeholder="VD: Thanh long loại 1, trọng lượng 350–600g/trái, không dập nát, sai số khối lượng tối đa 2%..."
              />
            </div>

            <div className="ecc-field ecc-field--full">
              <label>Thỏa thuận bổ sung</label>
              <textarea className="ecc-textarea" rows={2} value={form.notes} onChange={e => setField('notes', e.target.value)} placeholder="Các nội dung khác chưa nằm trong những mục trên..." />
            </div>

            {/* Insurance toggle */}
            <label className="ecc-insurance-toggle">
              <input type="checkbox" checked={showInsurance}
                onChange={e => setShowInsurance(e.target.checked)} />
              <span>Thêm thông tin bảo hiểm nông nghiệp (tùy chọn)</span>
            </label>

            {showInsurance && (
              <div className="ecc-insurance-section">
                <h4>Thông tin bảo hiểm của bạn</h4>
                <p className="ecc-ins-note">Nhập thông tin bảo hiểm nông nghiệp mà bạn đã mua từ công ty bảo hiểm bên ngoài.</p>
                <div className="ecc-row">
                  <div className="ecc-field">
                    <label>Tên công ty bảo hiểm <span className="ecc-req">*</span></label>
                    <input
                      className={errors.insuranceCompany ? 'ecc-input ecc-input--error' : 'ecc-input'}
                      value={insurance.insuranceCompany}
                      onChange={e => setInsField('insuranceCompany', e.target.value)}
                      placeholder="VD: Bao Viet, PVI..." />
                    {errors.insuranceCompany && <span className="ecc-err">{errors.insuranceCompany}</span>}
                  </div>
                  <div className="ecc-field">
                    <label>Số hợp đồng bảo hiểm <span className="ecc-req">*</span></label>
                    <input
                      className={errors.policyNumber ? 'ecc-input ecc-input--error' : 'ecc-input'}
                      value={insurance.policyNumber}
                      onChange={e => setInsField('policyNumber', e.target.value)}
                      placeholder="VD: BV-2024-001234" />
                    {errors.policyNumber && <span className="ecc-err">{errors.policyNumber}</span>}
                  </div>
                </div>
                <div className="ecc-row">
                  <div className="ecc-field">
                    <label>Giá trị được bảo hiểm (VND) <span className="ecc-req">*</span></label>
                    <input
                      className={errors.insuredValue ? 'ecc-input ecc-input--error' : 'ecc-input'}
                      type="number" min="0" step="1"
                      value={insurance.insuredValue}
                      onChange={e => setInsField('insuredValue', e.target.value)}
                      placeholder="VD: 500000000" />
                    {errors.insuredValue && <span className="ecc-err">{errors.insuredValue}</span>}
                  </div>
                  <div className="ecc-field">
                    <label>Sự kiện được bảo hiểm <span className="ecc-req">*</span></label>
                    <select
                      className={errors.coveredEvents ? 'ecc-select ecc-select--full ecc-input--error' : 'ecc-select ecc-select--full'}
                      value={insurance.coveredEvents}
                      onChange={e => setInsField('coveredEvents', e.target.value)}>
                      <option value="natural_disaster">Thiên tai</option>
                      <option value="disease">Dịch bệnh</option>
                      <option value="both">Cả hai (thiên tai + dịch bệnh)</option>
                    </select>
                    {errors.coveredEvents && <span className="ecc-err">{errors.coveredEvents}</span>}
                  </div>
                </div>
                <div className="ecc-row">
                  <div className="ecc-field">
                    <label>Hiệu lực từ <span className="ecc-req">*</span></label>
                    <input
                      className={errors.validFrom ? 'ecc-input ecc-input--error' : 'ecc-input'}
                      type="date" value={insurance.validFrom}
                      onChange={e => setInsField('validFrom', e.target.value)} />
                    {errors.validFrom && <span className="ecc-err">{errors.validFrom}</span>}
                  </div>
                  <div className="ecc-field">
                    <label>Hiệu lực đến <span className="ecc-req">*</span></label>
                    <input
                      className={errors.validTo ? 'ecc-input ecc-input--error' : 'ecc-input'}
                      type="date" min={insurance.validFrom || undefined}
                      value={insurance.validTo}
                      onChange={e => setInsField('validTo', e.target.value)} />
                    {errors.validTo && <span className="ecc-err">{errors.validTo}</span>}
                  </div>
                </div>
                <div className="ecc-field ecc-field--full">
                  <label>Điều khoản chia sẻ rủi ro (tùy chọn)</label>
                  <textarea className="ecc-textarea" rows={2}
                    value={insurance.riskSharingTerms}
                    onChange={e => setInsField('riskSharingTerms', e.target.value)}
                    placeholder="VD: Rủi ro thiên tai chia đều 50/50 giữa hai bên..." />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── BƯỚC 1: Xem xét ── */}
        {step === 1 && (
          <div className="ecc-card">
            <h3 className="ecc-card__title">Xem xét hợp đồng</h3>
            <div className="ecc-summary">
              <div className="ecc-summary__row"><span>Sản phẩm:</span><strong>{form.productName}</strong></div>
              <div className="ecc-summary__row"><span>Số lượng:</span><strong>{form.quantity} {form.unit}</strong></div>
              <div className="ecc-summary__row"><span>Cơ chế giá:</span><strong>{PRICING_METHOD_LABELS[form.pricingMethod]}</strong></div>
              <div className="ecc-summary__row"><span>{form.pricingMethod === 'fixed' ? 'Đơn giá' : 'Giá cơ sở'}:</span><strong>{fmtMoney(parseFloat(form.pricePerUnit) || 0)}/kg</strong></div>
              {form.pricingMethod === 'flexible' && <div className="ecc-summary__row"><span>Biên độ bảo vệ:</span><strong>{fmtMoney(form.floorPrice)}/kg — {fmtMoney(form.ceilingPrice)}/kg</strong></div>}
              {form.pricingMethod !== 'fixed' && <div className="ecc-summary__row"><span>Nguồn giá:</span><strong>{form.marketReferenceSource} · {form.marketReferenceLocation}</strong></div>}
              <div className="ecc-summary__row"><span>Ngày giao:</span><strong>{form.deliveryDate || '--'}</strong></div>
              <div className="ecc-summary__row"><span>Địa chỉ giao hàng:</span><strong>{form.deliveryAddress || '--'}</strong></div>
              <div className="ecc-summary__row"><span>Lịch thanh toán:</span><strong>{getPaymentScheduleLabel(form.paymentTerms, form.customFirstPayment, form.customOnDelivery)}</strong></div>
              <div className="ecc-summary__row"><span>Nhà sản xuất:</span><strong>{form.farmerName || '--'}</strong></div>
              <div className="ecc-summary__row"><span>Doanh nghiệp:</span><strong>{form.enterpriseName || user?.fullName || '--'}</strong></div>
              {form.notes && <div className="ecc-summary__row"><span>Ghi chú:</span><strong>{form.notes}</strong></div>}
              {form.qualityRequirements && <div className="ecc-summary__row"><span>Chất lượng:</span><strong>{form.qualityRequirements}</strong></div>}

              {showInsurance && insurance.insuranceCompany && (
                <>
                  <hr className="ecc-divider" />
                  <div className="ecc-summary__row"><span>Bảo hiểm:</span><strong>{insurance.insuranceCompany}</strong></div>
                  {insurance.policyNumber && <div className="ecc-summary__row"><span>Số HĐ BH:</span><strong>{insurance.policyNumber}</strong></div>}
                  {insurance.insuredValue && <div className="ecc-summary__row"><span>Giá trị BH:</span><strong>{fmtMoney(insurance.insuredValue)}</strong></div>}
                </>
              )}

              <hr className="ecc-divider" />
              <div className="ecc-summary__row ecc-summary__row--total"><span>Tổng giá trị:</span><strong>{fmtMoney(totalValue)}</strong></div>
              <div className="ecc-summary__row ecc-summary__row--fee"><span>Phí dịch vụ:</span><strong className="ecc-fee">DN {COMPANY.BUYER_SERVICE_FEE_RATE}% · Nông dân {COMPANY.SELLER_SERVICE_FEE_RATE}%</strong></div>
            </div>
          </div>
        )}

        {/* ── BƯỚC 2: Farmora xác nhận ── */}
        {step === 2 && (
          <div className="ecc-card ecc-card--center">
            <div className="ecc-verify__icon"><FiShield size={40} /></div>
            <h3 className="ecc-card__title">Farmora đang kiểm tra dữ liệu</h3>
            <p className="ecc-verify__desc">Hệ thống đang kiểm tra các trường bắt buộc và dấu vết tài khoản trước khi tạo bản hợp đồng điện tử.</p>
            <div className="ecc-verify__list">
              {[
                'Xác minh danh tính người bán',
                'Xác minh danh tính người mua',
                'Kiểm tra giá thị trường',
                'Kiểm tra năng lực cung ứng',
                'Kiểm tra đủ dữ liệu bắt buộc',
              ].map((item) => (
                <div key={item} className="ecc-verify__item">
                  <FiCheck size={14} /> {item}
                </div>
              ))}
            </div>
            <div className="ecc-verify__badge">
              <FiShield size={16} />
              <div>
                <strong>Hợp đồng được lưu dấu vết trên Farmora</strong>
                <p>Thanh toán trực tiếp — phí tách riêng — hỗ trợ đối chiếu chứng cứ</p>
              </div>
            </div>
          </div>
        )}

        {/* ── BƯỚC 3: Ký hợp đồng ── */}
        {step === 3 && (
          <div className="ecc-card">
            <div className="ecc-card__heading-row">
              <div><h3 className="ecc-card__title">Xác nhận & tạo hợp đồng</h3><p>Kiểm tra bản hợp đồng đầy đủ trước khi tạo bản nháp.</p></div>
              <button type="button" className="ecc-btn ecc-btn--download" onClick={handleDownloadPreview} disabled={exportingPdf}>
                <FiDownload /> {exportingPdf ? 'Đang tạo PDF...' : 'Tải bản xem trước'}
              </button>
            </div>

            <div className="ecc-contract-preview-shell">
              <div className="ecc-contract-preview-scale">
                <ContractDocument ref={contractDocumentRef} contract={contractPreview} preview />
              </div>
            </div>

            <div className="ecc-checkboxes">
              <label className="ecc-check-label">
                <input type="checkbox" checked={agreed.terms}
                  onChange={e => setAgreed(p => ({ ...p, terms: e.target.checked }))} />
                <span>Tôi đồng ý với{' '}
                  <button type="button" className="ecc-link-btn"
                    onClick={() => setShowTermsModal('contract')}>điều khoản hợp đồng
                  </button>{' '}và cam kết thực hiện đúng nội dung
                </span>
              </label>
              <label className="ecc-check-label">
                <input type="checkbox" checked={agreed.preon}
                  onChange={e => setAgreed(p => ({ ...p, preon: e.target.checked }))} />
                <span>Tôi đồng ý{' '}
                  <button type="button" className="ecc-link-btn"
                    onClick={() => setShowTermsModal('service')}>điều khoản phí dịch vụ
                  </button>{' '}tách riêng khỏi tiền hàng
                </span>
              </label>
            </div>

            <p className="ecc-sign-note">
              Sau khi tạo, hợp đồng sẽ ở trạng thái nháp. Vào trang chi tiết hợp đồng để gửi
              cho nông dân xem xét, ký xác nhận -- bạn sẽ ký chính thức sau khi nông dân đồng ý.
            </p>

            {errors.submit && (
              <div className="ecc-error-box">
                <FiAlertTriangle size={14} /> {errors.submit}
              </div>
            )}
          </div>
        )}

        {/* ── BƯỚC 4: Hoàn tất ── */}
        {step === 4 && (
          <div className="ecc-card ecc-card--center">
            <div className="ecc-done__icon"><FiCheckCircle size={48} /></div>
            <h3 className="ecc-card__title">Hợp đồng đã được tạo!</h3>
            <p>Mã hợp đồng: <strong>{createdContract?.contractCode || contractCode}</strong></p>
            <p>Hợp đồng đang ở trạng thái nháp. Vào trang chi tiết hợp đồng để gửi cho nông dân xem xét và xác nhận.</p>
            <div className="ecc-done__summary">
              <div><span>Sản phẩm:</span><strong>{form.productName}</strong></div>
              <div><span>Giá trị:</span><strong>{fmtMoney(createdContract?.totalValue || totalValue)}</strong></div>
              <div><span>Phí dịch vụ:</span><strong>DN {COMPANY.BUYER_SERVICE_FEE_RATE}% · Nông dân {COMPANY.SELLER_SERVICE_FEE_RATE}%</strong></div>
              <div><span>Trạng thái:</span><strong className="ecc-status-active">{createdContract?.status || 'pending'}</strong></div>
            </div>
            <div className="ecc-done__actions">
              <button className="ecc-btn ecc-btn--primary"
                onClick={() => navigate('/enterprise/contracts')}>Về Dashboard</button>
              <button className="ecc-btn ecc-btn--outline"
                onClick={() => createdContract?.id && navigate(`/enterprise/contracts/${createdContract.id}`)}>Xem chi tiết & nhắn tin</button>
            </div>
          </div>
        )}

        {/* ── Navigation ── */}
        {step < 4 && (
          <div className="ecc-nav">
            <button className="ecc-btn ecc-btn--outline" onClick={handleBack} disabled={step === 0}>
              Quay lại
            </button>
            {step < 3 ? (
              <button className="ecc-btn ecc-btn--primary" onClick={handleNext}>
                Tiếp tục <FiArrowRight size={14} />
              </button>
            ) : (
              <button className="ecc-btn ecc-btn--primary"
                onClick={handleSubmitProposal}
                disabled={!canSign || loading}>
                {loading ? 'Đang tạo hợp đồng...' : 'Tạo hợp đồng'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Terms Modal */}
      {showTermsModal && (
        <TermsModal
          type={showTermsModal}
          onClose={() => setShowTermsModal(null)}
          onAgree={() => {
            if (showTermsModal === 'contract') setAgreed(p => ({ ...p, terms: true }));
            else setAgreed(p => ({ ...p, preon: true }));
            setShowTermsModal(null);
          }}
        />
      )}
    </div>
  );
}
