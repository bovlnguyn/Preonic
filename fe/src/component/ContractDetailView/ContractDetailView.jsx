import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCheck, FiX, FiAlertTriangle, FiMessageCircle, FiShield, FiTrash2, FiDownload, FiTrendingUp } from 'react-icons/fi';
import contractService from '../../services/contract.service';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useMessagingWidget } from '../../contexts/MessagingWidgetContext';
import { resolveContractStatusLabel, resolvePaymentTermsLabel } from '../../constants/contract';
import ContractFlow from '../ContractFlow/ContractFlow';
import DirectPaymentPanel from '../DirectPaymentPanel/DirectPaymentPanel';
import FarmerSectionHeader from '../FarmerDashboard/components/SectionHeader';
import EnterpriseSectionHeader from '../EnterpriseDashboard/components/SectionHeader';
import ContractDocument, { PRICING_METHOD_LABELS } from '../ContractDocument/ContractDocument';
import { downloadContractPdf } from '../../utils/contractPdf';
import './ContractDetailView.css';

const FLOW_STEPS = [
  { key: 'proposed',        label: 'Đề xuất' },
  { key: 'farmer_sign',     label: 'Nông dân xác nhận' },
  { key: 'enterprise_sign', label: 'Doanh nghiệp ký' },
  { key: 'done',            label: 'Có hiệu lực' },
];

const TERMINAL_STATUSES = ['cancelled', 'disputed'];
// 'active' được backend kiểm tra theo tình trạng thanh toán để tránh hủy khi
// một khoản chuyển tiền đã bắt đầu xử lý. 'draft' chưa từng gửi cho Farmer nên
// khong can luong huy -- Enterprise xoa han thay vi huy (xem canDelete ben duoi).
const CAN_CANCEL_STATUSES = ['pending', 'active'];

// Nong dan phai ky truoc, den luot doanh nghiep ky sau khi kich hoat hop dong
const resolveFlowProgress = (contract) => {
  const cancelled = TERMINAL_STATUSES.includes(contract.status);
  if (contract.status === 'active' || contract.status === 'completed')
    return { currentIndex: FLOW_STEPS.length, cancelled: false };
  if (cancelled) {
    const reachedIndex = contract.signedByFarmer ? 2 : 1;
    return { currentIndex: reachedIndex, cancelled: true };
  }
  if (contract.signedByEnterprise && contract.signedByFarmer)
    return { currentIndex: FLOW_STEPS.length, cancelled: false };
  if (contract.signedByFarmer)
    return { currentIndex: 2, cancelled: false };
  return { currentIndex: 1, cancelled: false };
};

const fmtMoney = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const fmtDate  = (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Chưa cập nhật');

const COVERED_EVENTS_LABEL = {
  natural_disaster: 'Thiên tai',
  disease:          'Dịch bệnh',
  both:             'Cả hai (thiên tai + dịch bệnh)',
};

const INSURANCE_STATUS_LABEL = {
  none:      'Không có',
  pending:   'Chờ xử lý',
  active:    'Đang hiệu lực',
  expired:   'Đã hết hạn',
  cancelled: 'Đã hủy',
};

// ── Modal hủy hợp đồng ────────────────────────────────────
function CancelModal({ acting, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  return (
    <div className="cdv-modal-overlay" onClick={onClose}>
      <div className="cdv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cdv-modal__header">
          <FiAlertTriangle size={20} color="#dc2626" />
          <h3>Xác nhận hủy hợp đồng</h3>
        </div>
        <p className="cdv-modal__desc">
          Yêu cầu hủy sẽ được gửi đến bên còn lại. Hợp đồng chỉ bị hủy chính thức
          khi bên kia xác nhận đồng ý.
        </p>
        <div className="cdv-modal__field">
          <label>Lý do hủy hợp đồng <span style={{ color: '#dc2626' }}>*</span></label>
          <textarea
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="VD: Giá cả không phù hợp, thay đổi kế hoạch kinh doanh..."
          />
        </div>
        <div className="cdv-modal__actions">
          <button className="cdv-btn cdv-btn--outline" onClick={onClose} disabled={acting}>
            Đóng
          </button>
          <button
            className="cdv-btn cdv-btn--danger"
            onClick={() => onConfirm(reason)}
            disabled={acting || !reason.trim()}
          >
            {acting ? 'Đang gửi...' : 'Gửi yêu cầu hủy'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Modal xóa hợp đồng nháp ───────────────────────────────
function DeleteModal({ contract, acting, onConfirm, onClose }) {
  return (
    <div className="cdv-modal-overlay" onClick={onClose}>
      <div className="cdv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cdv-modal__header">
          <FiAlertTriangle size={20} color="#dc2626" />
          <h3>Xóa hợp đồng nháp</h3>
        </div>
        <p className="cdv-modal__desc">
          Hợp đồng <strong>{contract.contractCode}</strong> chưa được gửi cho nông dân.
          Xóa sẽ gỡ bỏ vĩnh viễn hợp đồng này và không thể hoàn tác.
        </p>
        <div className="cdv-modal__actions">
          <button className="cdv-btn cdv-btn--outline" onClick={onClose} disabled={acting}>
            Đóng
          </button>
          <button className="cdv-btn cdv-btn--danger" onClick={onConfirm} disabled={acting}>
            {acting ? 'Đang xóa...' : 'Xóa hợp đồng'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Modal xác nhận đồng ý hủy (bên bị yêu cầu hủy) ───────
function ConfirmCancelModal({ contract, acting, onConfirm, onDecline, onClose }) {
  return (
    <div className="cdv-modal-overlay" onClick={onClose}>
      <div className="cdv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cdv-modal__header">
          <FiAlertTriangle size={20} color="#dc2626" />
          <h3>Yêu cầu hủy hợp đồng</h3>
        </div>
        <p className="cdv-modal__desc">
          Bên kia đã gửi yêu cầu hủy hợp đồng <strong>{contract.contractCode}</strong>.
        </p>
        {contract.cancelReason && (
          <div className="cdv-modal__reason">
            <strong>Lý do:</strong> {contract.cancelReason}
          </div>
        )}
        <p className="cdv-modal__desc" style={{ marginTop: 12 }}>
          Bạn có đồng ý hủy hợp đồng này không?
        </p>
        <div className="cdv-modal__actions">
          <button className="cdv-btn cdv-btn--outline" onClick={onDecline} disabled={acting}>
            Không đồng ý
          </button>
          <button className="cdv-btn cdv-btn--danger" onClick={onConfirm} disabled={acting}>
            {acting ? 'Đang xử lý...' : 'Đồng ý hủy'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────
export default function ContractDetailView() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast    = useToast();
  const { openChatWith } = useMessagingWidget();

  const [contract, setContract]         = useState(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [acting, setActing]             = useState(false);
  const [showSignReject, setShowSignReject] = useState(false); // popup từ chối ký
  const [signRejectReason, setSignRejectReason] = useState('');
  const [showCancelModal, setShowCancelModal]   = useState(false); // popup hủy HĐ
  const [showConfirmCancel, setShowConfirmCancel] = useState(false); // popup xác nhận hủy
  const [showDeleteModal, setShowDeleteModal]   = useState(false); // popup xóa HĐ nháp
  const [exporting, setExporting]               = useState(false);
  const contractDocumentRef = useRef(null);

  const backPath = user?.role === 'farmer' ? '/farmer/contracts' : '/enterprise/contracts';
  const isFarmer = user?.role === 'farmer';

  const load = () => {
    setLoading(true);
    contractService.getById(id)
      .then(res => setContract(res?.data?.contract || null))
      .catch(err => setError(err?.message || 'Không thể tải thông tin hợp đồng.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleDownload = async () => {
    setExporting(true);
    try {
      await downloadContractPdf(contractDocumentRef.current, contract?.contractCode);
      toast.success('Đã tạo bản hợp đồng PDF để tải về máy');
    } catch (err) {
      toast.error(err?.message || 'Không thể tạo bản hợp đồng PDF lúc này.');
    } finally {
      setExporting(false);
    }
  };

  // Gửi đề xuất (draft) cho nông dân
  const handleSubmit = async () => {
    setActing(true);
    try {
      await contractService.submit(id);
      toast.success('Đã gửi đề xuất hợp đồng cho nông dân');
      load();
    } catch (err) {
      toast.error(err?.message || 'Gửi đề xuất hợp đồng thất bại, vui lòng thử lại.');
    } finally {
      setActing(false);
    }
  };

  // Ký xác nhận
  const handleSign = async () => {
    setActing(true);
    try {
      await contractService.sign(id);
      toast.success('Ký xác nhận hợp đồng thành công');
      load();
    } catch (err) {
      const message = err?.message || 'Ký hợp đồng thất bại, vui lòng thử lại.';
      toast.error(message);
      if (
        isFarmer &&
        contract?.paymentFlow === 'direct_v2' &&
        /tài khoản|tai khoan|nhận tiền|nhan tien/i.test(message)
      ) {
        navigate('/farmer/billing');
      }
    } finally {
      setActing(false);
    }
  };

  // Từ chối ký (farmer từ chối đề xuất)
  const handleSignReject = async () => {
    setActing(true);
    try {
      await contractService.reject(id, signRejectReason);
      toast.success('Đã từ chối hợp đồng');
      setShowSignReject(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Từ chối hợp đồng thất bại.');
    } finally {
      setActing(false);
    }
  };

  // Gửi yêu cầu hủy (cả 2 bên)
  const handleRequestCancel = async (reason) => {
    if (!reason.trim()) return;
    setActing(true);
    try {
      await contractService.cancel(id, reason);
      toast.success('Đã gửi yêu cầu hủy hợp đồng. Chờ bên kia xác nhận.');
      setShowCancelModal(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Gửi yêu cầu hủy thất bại.');
    } finally {
      setActing(false);
    }
  };

  // Bên bị hủy xác nhận đồng ý hủy
  const handleConfirmCancel = async () => {
    setActing(true);
    try {
      await contractService.confirmCancel(id);
      toast.success('Hợp đồng đã được hủy chính thức.');
      setShowConfirmCancel(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Xác nhận hủy thất bại.');
    } finally {
      setActing(false);
    }
  };

  // Xóa hợp đồng nháp (chưa từng gửi cho nông dân)
  const handleDelete = async () => {
    setActing(true);
    try {
      await contractService.remove(id);
      toast.success('Đã xóa hợp đồng nháp');
      navigate(backPath);
    } catch (err) {
      toast.error(err?.message || 'Xóa hợp đồng thất bại.');
    } finally {
      setActing(false);
      setShowDeleteModal(false);
    }
  };

  // Bên bị hủy từ chối xác nhận hủy (giữ nguyên hợp đồng)
  const handleDeclineCancel = async () => {
    setActing(true);
    try {
      await contractService.declineCancel(id);
      toast.success('Đã từ chối yêu cầu hủy. Hợp đồng tiếp tục có hiệu lực.');
      setShowConfirmCancel(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Thao tác thất bại.');
    } finally {
      setActing(false);
    }
  };

  if (loading) return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className={`spinner-border ${isFarmer ? 'text-success' : 'text-primary'}`} role="status" />
    </div>
  );

  if (error || !contract) return (
    <div style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <p style={{ color: '#dc2626' }}>{error || 'Không tìm thấy hợp đồng.'}</p>
      <button className="cdv-btn cdv-btn--outline" onClick={() => navigate(backPath)}>
        <FiArrowLeft /> Quay lại
      </button>
    </div>
  );

  const mySigned  = isFarmer ? contract.signedByFarmer : contract.signedByEnterprise;
  const isTerminal = TERMINAL_STATUSES.includes(contract.status);

  // Doanh nghiep chi duoc ky sau khi nong dan da ky (khop guard o BE contract.service.ts#signContract)
  const waitingOnFarmer = !isFarmer && !contract.signedByFarmer;

  // Enterprise: hop dong con la ban nhap, chua gui cho nong dan
  const canSubmit = !isFarmer && contract.status === 'draft';

  // Có thể ký nếu chưa ký, HĐ chưa kết thúc, chưa gửi (draft), và (là nông dân hoặc nông dân đã ký)
  const canSign = !mySigned && !isTerminal && contract.status !== 'cancel_pending'
    && contract.status !== 'draft' && !waitingOnFarmer;

  // Direct V2 có thể yêu cầu hủy khi ACTIVE nếu chưa có khoản tiền nào đã báo
  // chuyển/đã nhận; backend là nơi quyết định cuối cùng để tránh race condition.
  const canCancel = CAN_CANCEL_STATUSES.includes(contract.status)
    || (contract.paymentFlow === 'direct_v2' && contract.status === 'active');

  // Doanh nghiệp: HĐ còn là bản nháp, chưa từng gửi cho nông dân -- xóa hẳn thay vì hủy
  const canDelete = !isFarmer && contract.status === 'draft';

  // Bên bị yêu cầu hủy: cancel_pending và mình không phải người gửi yêu cầu
  const isCancelRequester = contract.cancelRequestedBy === user?.id;
  const canRespondToCancel = contract.status === 'cancel_pending' && !isCancelRequester;

  const { currentIndex, cancelled } = resolveFlowProgress(contract);
  const partnerId = isFarmer ? contract.enterprise?.id : contract.farmer?.id;
  const partnerName = isFarmer ? contract.enterprise?.name : contract.farmer?.name;

  return (
    <div className={`cdv-page${isFarmer ? ' cdv-page--farmer' : ' cdv-page--enterprise'}`}>
      {isFarmer ? (
        <>
          <div className="cdv-farmer-top-actions">
            <button className="cdv-back cdv-back--button" onClick={() => navigate(backPath)}>
              <FiArrowLeft size={15} /> Quay lại
            </button>
            {partnerId && (
              <button
                className="cdv-message-btn"
                onClick={() => openChatWith(partnerId, partnerName)}
              >
                <FiMessageCircle size={14} /> Nhắn tin
              </button>
            )}
          </div>

          <FarmerSectionHeader
            breadcrumb="Hợp đồng / Chi tiết hợp đồng"
            eyebrow="Hợp đồng"
            title="Chi tiết hợp đồng bao tiêu nông sản"
            desc={`Theo dõi điều khoản, chữ ký và tiến độ thực hiện hợp đồng ${contract.contractCode}.`}
          />
        </>
      ) : (
        <>
          <div className="ent-page-top-actions cdv-enterprise-top-actions">
            <button type="button" className="ent-back-button" onClick={() => navigate(backPath)}>
              <FiArrowLeft size={16} /> Quay lại
            </button>
            {partnerId && (
              <button
                type="button"
                className="ent-page-action-button"
                onClick={() => openChatWith(partnerId, partnerName)}
              >
                <FiMessageCircle size={15} /> Nhắn tin
              </button>
            )}
          </div>

          <EnterpriseSectionHeader
            breadcrumb={{
              items: [
                { label: 'Hợp đồng', to: '/enterprise/contracts' },
                { label: 'Chi tiết hợp đồng' },
              ],
            }}
            eyebrow="Hợp đồng"
            title="Chi tiết hợp đồng bao tiêu nông sản"
            desc={`Theo dõi điều khoản, thanh toán trực tiếp và tiến độ thực hiện hợp đồng ${contract.contractCode}.`}
          />
        </>
      )}

      <div className="cdv-detail-shell">
        <ContractFlow steps={FLOW_STEPS} currentIndex={currentIndex} cancelled={cancelled} />

      <div className="cdv-card">
        <div className="cdv-card__header">
          <div>
            <h3>HỢP ĐỒNG BAO TIÊU NÔNG SẢN</h3>
            <p>Số: {contract.contractCode}</p>
          </div>
          <div className="cdv-card__header-actions">
            <button type="button" className="cdv-download" onClick={handleDownload} disabled={exporting}>
              <FiDownload /> {exporting ? 'Đang tạo PDF...' : 'Tải hợp đồng'}
            </button>
            <span className={`cdv-badge cdv-badge--${contract.status}`}>
              {resolveContractStatusLabel(contract)}
            </span>
          </div>
        </div>

        {/* Thông tin hợp đồng */}
        <div className="cdv-summary">
          <div className="cdv-summary__row"><span>Doanh nghiệp:</span><strong>{contract.enterprise?.name}</strong></div>
          <div className="cdv-summary__row"><span>Nông dân:</span><strong>{contract.farmer?.name}</strong></div>
          <div className="cdv-summary__row"><span>Sản phẩm:</span><strong>{contract.product?.name}</strong></div>
          <div className="cdv-summary__row"><span>Số lượng:</span><strong>{contract.quantity} {contract.unit}</strong></div>
          <div className="cdv-summary__row"><span>Giá cơ sở:</span><strong>{fmtMoney(contract.pricePerUnit)}/{contract.unit}</strong></div>
          <div className="cdv-summary__row"><span>Phương pháp giá:</span><strong>{PRICING_METHOD_LABELS[contract.pricingMethod || 'fixed']}</strong></div>
          {contract.pricingMethod === 'flexible' && (
            <>
              <div className="cdv-summary__row"><span>Biên độ bảo vệ:</span><strong>{fmtMoney(contract.floorPrice)} – {fmtMoney(contract.ceilingPrice)}/{contract.unit}</strong></div>
              <div className="cdv-summary__row"><span>Tỷ lệ chia sẻ biến động:</span><strong>{Number(contract.marketSharePercentage || 50).toLocaleString('vi-VN')}%</strong></div>
            </>
          )}
          {contract.pricingMethod !== 'fixed' && (
            <>
              <div className="cdv-summary__row"><span>Giá tham chiếu lúc ký:</span><strong>{fmtMoney(contract.marketPriceAtSigning)}/{contract.unit}</strong></div>
              <div className="cdv-summary__row"><span>Nguồn giá tham chiếu:</span><strong>{contract.marketReferenceSource || 'Chưa cập nhật'} · {contract.marketReferenceLocation || 'Chưa cập nhật'}</strong></div>
              <div className="cdv-summary__row"><span>Cách lấy giá:</span><strong>{contract.marketReferenceType === 'retail' ? 'Giá bán lẻ' : 'Giá bán sỉ'} · Trung bình {contract.marketAverageDays || 7} ngày</strong></div>
            </>
          )}
          <div className="cdv-summary__row"><span>Ngày giao hàng:</span><strong>{fmtDate(contract.deliveryDate)}</strong></div>
          <div className="cdv-summary__row">
            <span>Lịch thanh toán:</span>
            <strong>{resolvePaymentTermsLabel(contract)}</strong>
          </div>
          <div className="cdv-summary__row">
            <span>Phương thức thanh toán:</span>
            <strong>Doanh nghiệp chuyển trực tiếp cho nông dân</strong>
          </div>
          {contract.farmLocation && <div className="cdv-summary__row"><span>Khu vực:</span><strong>{contract.farmLocation}</strong></div>}
          {contract.deliveryAddress && <div className="cdv-summary__row"><span>Địa chỉ giao hàng:</span><strong>{contract.deliveryAddress}</strong></div>}
          {contract.qualityRequirements && <div className="cdv-summary__row"><span>Tiêu chuẩn chất lượng:</span><strong>{contract.qualityRequirements}</strong></div>}
          {contract.priceAdjustmentNotes && <div className="cdv-summary__row"><span>Quy tắc giá dự phòng:</span><strong>{contract.priceAdjustmentNotes}</strong></div>}
          {contract.notes && <div className="cdv-summary__row"><span>Ghi chú:</span><strong>{contract.notes}</strong></div>}
          <hr className="cdv-divider" />
          <div className="cdv-summary__row cdv-summary__row--total"><span>Tổng giá trị:</span><strong>{fmtMoney(contract.totalValue)}</strong></div>
          <div className="cdv-summary__row">
            <span>Phí dịch vụ:</span>
            <strong>DN 0,5% · Nông dân 0,3% (ghi nhận theo từng khoản thanh toán)</strong>
          </div>
        </div>

        {/* Bảo hiểm nông nghiệp */}
        {contract.insuranceEnabled && (
          <div className="cdv-summary cdv-insurance">
            <h4 className="cdv-insurance__title"><FiShield size={14} /> Thông tin bảo hiểm nông nghiệp</h4>
            {contract.insuranceProvider && <div className="cdv-summary__row"><span>Công ty bảo hiểm:</span><strong>{contract.insuranceProvider}</strong></div>}
            {contract.insurancePolicyNumber && <div className="cdv-summary__row"><span>Số hợp đồng bảo hiểm:</span><strong>{contract.insurancePolicyNumber}</strong></div>}
            {contract.insuredValue > 0 && <div className="cdv-summary__row"><span>Giá trị được bảo hiểm:</span><strong>{fmtMoney(contract.insuredValue)}</strong></div>}
            {contract.insuranceCoveredEvents && (
              <div className="cdv-summary__row"><span>Sự kiện được bảo hiểm:</span><strong>{COVERED_EVENTS_LABEL[contract.insuranceCoveredEvents] || contract.insuranceCoveredEvents}</strong></div>
            )}
            {(contract.insuranceValidFrom || contract.insuranceValidTo) && (
              <div className="cdv-summary__row">
                <span>Hiệu lực:</span>
                <strong>{fmtDate(contract.insuranceValidFrom)} — {fmtDate(contract.insuranceValidTo)}</strong>
              </div>
            )}
            {contract.insuranceRiskSharingTerms && (
              <div className="cdv-summary__row"><span>Điều khoản chia sẻ rủi ro:</span><strong>{contract.insuranceRiskSharingTerms}</strong></div>
            )}
            <div className="cdv-summary__row"><span>Trạng thái:</span><strong>{INSURANCE_STATUS_LABEL[contract.insuranceStatus] || contract.insuranceStatus}</strong></div>
          </div>
        )}

        {/* Chữ ký */}
        <div className="cdv-signatures">
          <div className={`cdv-sig ${contract.signedByEnterprise ? 'cdv-sig--signed' : ''}`}>
            <span className="cdv-sig__role">Bên mua (Doanh nghiệp)</span>
            <strong className="cdv-sig__name">{contract.enterprise?.name}</strong>
            <span className="cdv-sig__status">
              {contract.signedByEnterprise
                ? <><FiCheck size={12} /> Đã ký{contract.enterpriseSignedAt ? ` · ${new Date(contract.enterpriseSignedAt).toLocaleString('vi-VN')}` : ''}</>
                : 'Chưa ký'}
            </span>
          </div>
          <div className={`cdv-sig ${contract.signedByFarmer ? 'cdv-sig--signed' : ''}`}>
            <span className="cdv-sig__role">Bên bán (Nông dân)</span>
            <strong className="cdv-sig__name">{contract.farmer?.name}</strong>
            <span className="cdv-sig__status">
              {contract.signedByFarmer
                ? <><FiCheck size={12} /> Đã ký{contract.farmerSignedAt ? ` · ${new Date(contract.farmerSignedAt).toLocaleString('vi-VN')}` : ''}</>
                : 'Chưa ký'}
            </span>
          </div>
        </div>

        {contract.contractSnapshotHash && (
          <div className="cdv-evidence" role="note">
            <FiTrendingUp />
            <div><strong>Dấu vết hợp đồng điện tử</strong><span>SHA-256: {contract.contractSnapshotHash}</span></div>
          </div>
        )}

        {/* Thông báo lý do hủy */}
        {contract.status === 'cancelled' && contract.cancelReason && (
          <div className="cdv-note cdv-note--danger">
            <FiAlertTriangle size={14} /> Lý do hủy: {contract.cancelReason}
          </div>
        )}

        {/* Thông báo đang chờ xác nhận hủy */}
        {contract.status === 'cancel_pending' && (
          <div className="cdv-note cdv-note--warning">
            <FiAlertTriangle size={14} />
            {isCancelRequester
              ? `Bạn đã gửi yêu cầu hủy. Đang chờ ${isFarmer ? 'doanh nghiệp' : 'nông dân'} xác nhận.`
              : `${isFarmer ? 'Doanh nghiệp' : 'Nông dân'} đã gửi yêu cầu hủy hợp đồng.`
            }
            {contract.cancelReason && <div style={{ marginTop: 4 }}>Lý do: <strong>{contract.cancelReason}</strong></div>}
          </div>
        )}

        {/* Doanh nghiệp: chờ nông dân xác nhận trước khi được ký (chỉ khi đã gửi) */}
        {waitingOnFarmer && !isTerminal && contract.status !== 'cancel_pending' && contract.status !== 'draft' && (
          <div className="cdv-note cdv-note--info">
            Đang chờ nông dân xác nhận đề xuất. Bạn sẽ có thể ký chính thức sau khi nông dân đồng ý.
          </div>
        )}

        {/* Đã ký rồi — hiện thông báo chờ bên kia */}
        {!isTerminal && contract.status !== 'cancel_pending' && mySigned && (
          <div className="cdv-note cdv-note--success">
            <FiCheck size={14} /> Bạn đã ký xác nhận hợp đồng này
            {contract.signedAt ? ` vào ${fmtDate(contract.signedAt)}` : ''}.
            {(isFarmer ? !contract.signedByEnterprise : !contract.signedByFarmer) &&
              ` Đang chờ ${isFarmer ? 'doanh nghiệp' : 'nông dân'} ký.`}
          </div>
        )}

        {/* ── Khu vực hành động ── */}
        <div className="cdv-actions">

          {/* Enterprise: gửi bản nháp cho nông dân */}
          {canSubmit && (
            <button className="cdv-btn cdv-btn--primary" onClick={handleSubmit} disabled={acting}>
              <FiCheck size={14} /> {acting ? 'Đang xử lý...' : 'Gửi cho nông dân'}
            </button>
          )}

          {/* Ký xác nhận + từ chối ký (farmer chưa ký) */}
          {canSign && !showSignReject && (
            <>
              {isFarmer && (
                <button className="cdv-btn cdv-btn--danger" onClick={() => setShowSignReject(true)} disabled={acting}>
                  <FiX size={14} /> Từ chối
                </button>
              )}
              <button className="cdv-btn cdv-btn--primary" onClick={handleSign} disabled={acting}>
                <FiCheck size={14} /> {acting ? 'Đang xử lý...' : 'Ký xác nhận'}
              </button>
            </>
          )}

          {/* Popup từ chối ký */}
          {canSign && showSignReject && isFarmer && (
            <div className="cdv-reject">
              <label>Lý do từ chối (tùy chọn)</label>
              <textarea
                rows={3}
                value={signRejectReason}
                onChange={(e) => setSignRejectReason(e.target.value)}
                placeholder="VD: Giá chưa phù hợp, thời gian giao hàng không khả thi..."
              />
              <div className="cdv-reject__actions">
                <button className="cdv-btn cdv-btn--outline" onClick={() => setShowSignReject(false)} disabled={acting}>Hủy</button>
                <button className="cdv-btn cdv-btn--danger" onClick={handleSignReject} disabled={acting}>
                  {acting ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                </button>
              </div>
            </div>
          )}

          {/* Doanh nghiệp: xóa hẳn hợp đồng nháp thay vì hủy */}
          {canDelete && !showSignReject && (
            <button className="cdv-btn cdv-btn--ghost" onClick={() => setShowDeleteModal(true)} disabled={acting}>
              <FiTrash2 size={14} /> Xóa hợp đồng
            </button>
          )}

          {/* Nút hủy hợp đồng — cả 2 bên đều có */}
          {canCancel && !showSignReject && (
            <button className="cdv-btn cdv-btn--ghost" onClick={() => setShowCancelModal(true)} disabled={acting}>
              <FiX size={14} /> Hủy hợp đồng
            </button>
          )}

          {/* Bên bị yêu cầu hủy: xác nhận hoặc từ chối */}
          {canRespondToCancel && (
            <button className="cdv-btn cdv-btn--warning" onClick={() => setShowConfirmCancel(true)} disabled={acting}>
              <FiAlertTriangle size={14} /> Xem & Phản hồi yêu cầu hủy
            </button>
          )}
        </div>
      </div>

      {contract.paymentFlow === 'direct_v2' ? (
        <DirectPaymentPanel
          contract={contract}
          userRole={user?.role}
          onContractRefresh={load}
        />
      ) : (
        <div className="cdv-payment-migration-notice" role="status">
          <FiAlertTriangle />
          <div>
            <strong>Hợp đồng đang chờ chuyển đổi dữ liệu thanh toán</strong>
            <p>Không thể tạo giao dịch mới cho hợp đồng này cho đến khi dữ liệu được chuyển sang luồng thanh toán trực tiếp.</p>
          </div>
        </div>
      )}
      </div>

      <div className="cdv-pdf-source" aria-hidden="true">
        <ContractDocument
          ref={contractDocumentRef}
          contract={{ ...contract, paymentTermsLabel: resolvePaymentTermsLabel(contract) }}
        />
      </div>

      {/* Modal xóa hợp đồng nháp */}
      {showDeleteModal && (
        <DeleteModal
          contract={contract}
          acting={acting}
          onConfirm={handleDelete}
          onClose={() => setShowDeleteModal(false)}
        />
      )}

      {/* Modal hủy hợp đồng */}
      {showCancelModal && (
        <CancelModal
          acting={acting}
          onConfirm={handleRequestCancel}
          onClose={() => setShowCancelModal(false)}
        />
      )}

      {/* Modal xác nhận hủy (bên bị yêu cầu) */}
      {showConfirmCancel && (
        <ConfirmCancelModal
          contract={contract}
          acting={acting}
          onConfirm={handleConfirmCancel}
          onDecline={handleDeclineCancel}
          onClose={() => setShowConfirmCancel(false)}
        />
      )}
    </div>
  );
}
