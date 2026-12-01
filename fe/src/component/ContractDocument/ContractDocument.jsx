import React, { forwardRef } from 'react';
import { COMPANY } from '../../constants';
import './ContractDocument.css';

const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')} đồng`;
const date = (value) => value ? new Date(value).toLocaleDateString('vi-VN') : 'Chưa xác định';

export const PRICING_METHOD_LABELS = {
  fixed: 'Giá cố định',
  market: 'Giá theo thị trường',
  flexible: 'Giá linh hoạt có sàn và trần',
};

const SignatureBlock = ({ role, name, signed, signedAt }) => (
  <div className="fcd-signature">
    <strong>{role}</strong>
    <span>{name || 'Chưa cập nhật'}</span>
    <div className={signed ? 'fcd-signature__stamp is-signed' : 'fcd-signature__stamp'}>
      {signed ? 'ĐÃ XÁC NHẬN ĐIỆN TỬ' : 'CHƯA XÁC NHẬN'}
    </div>
    <small>{signedAt ? `Thời điểm: ${new Date(signedAt).toLocaleString('vi-VN')}` : 'Ký trên tài khoản Farmora'}</small>
  </div>
);

const PartyBlock = ({ role, party, fallbackName }) => (
  <div>
    <span>{role}</span>
    <strong>{party?.businessName || fallbackName || party?.name || 'Chưa cập nhật'}</strong>
    {party?.businessName && party?.name && <p>Đại diện/Tài khoản: {party.name}</p>}
    <p>Mã số thuế: {party?.taxCode || 'Không áp dụng/Chưa cập nhật'}</p>
    <p>Điện thoại: {party?.phone || 'Chưa cập nhật'} · Email: {party?.email || 'Chưa cập nhật'}</p>
    <p>Địa chỉ: {party?.address || 'Chưa cập nhật'}</p>
  </div>
);

const ContractDocument = forwardRef(function ContractDocument({ contract, preview = false }, ref) {
  const pricingMethod = contract.pricingMethod || 'fixed';
  const priceUnit = contract.unit || 'kg';
  const paymentLabel = contract.paymentScheduleLabel || contract.paymentTermsLabel || contract.paymentTerms || 'Theo thỏa thuận';
  const hash = contract.contractSnapshotHash || 'Sẽ được tạo và khóa tại lần ký đầu tiên';

  return (
    <article ref={ref} className="farmora-contract-document">
      <header className="fcd-header">
        <div className="fcd-brand"><span>F</span><div><strong>FARMORA</strong><small>NÔNG NGHIỆP SỐ</small></div></div>
        <div className="fcd-national"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><span>Độc lập – Tự do – Hạnh phúc</span></div>
      </header>

      <section className="fcd-title">
        <span>{preview ? 'BẢN XEM TRƯỚC' : 'BẢN HỢP ĐỒNG ĐIỆN TỬ'}</span>
        <h1>HỢP ĐỒNG BAO TIÊU NÔNG SẢN</h1>
        <p>Số: {contract.contractCode || 'Đang khởi tạo'}</p>
      </section>

      <p className="fcd-basis">Căn cứ Bộ luật Dân sự số 91/2015/QH13, Luật Thương mại số 36/2005/QH11, Luật Giao dịch điện tử số 20/2023/QH15 và các văn bản sửa đổi, hướng dẫn có liên quan; căn cứ nhu cầu và khả năng thực hiện của các bên.</p>

      <section className="fcd-parties">
        <PartyBlock role="BÊN BÁN (BÊN A)" party={contract.farmer} fallbackName={contract.farmerName} />
        <PartyBlock role="BÊN MUA (BÊN B)" party={contract.enterprise} fallbackName={contract.enterpriseName} />
      </section>

      <section className="fcd-clause">
        <h2>Điều 1. Hàng hóa, số lượng và chất lượng</h2>
        <div className="fcd-table">
          <div><span>Nông sản</span><strong>{contract.productName || contract.product?.name || 'Chưa cập nhật'}</strong></div>
          <div><span>Số lượng</span><strong>{contract.quantity || 0} {priceUnit}</strong></div>
          <div><span>Tiêu chuẩn chất lượng</span><strong>{contract.qualityRequirements || 'Theo mô tả sản phẩm, hồ sơ mùa vụ và biên bản kiểm nhận hai bên.'}</strong></div>
          <div><span>Ngày giao dự kiến</span><strong>{date(contract.deliveryDate)}</strong></div>
          <div className="fcd-table__wide"><span>Địa điểm giao</span><strong>{contract.deliveryAddress || 'Chưa cập nhật'}</strong></div>
        </div>
        <p>Bên mua có quyền kiểm đếm và kiểm tra chất lượng khi nhận hàng. Chênh lệch phải được lập thành biên bản có hình ảnh hoặc dữ liệu đối chiếu trên Farmora.</p>
      </section>

      <section className="fcd-clause">
        <h2>Điều 2. Giá và cơ chế điều chỉnh</h2>
        <div className="fcd-price-highlight">
          <div><span>Phương pháp</span><strong>{PRICING_METHOD_LABELS[pricingMethod]}</strong></div>
          <div><span>Giá cơ sở</span><strong>{money(contract.pricePerUnit)}/{priceUnit}</strong></div>
          <div><span>{contract.finalPricePerUnit ? 'Giá trị sau chốt' : 'Giá trị tạm tính'}</span><strong>{money(contract.totalValue)}</strong></div>
        </div>
        {pricingMethod === 'flexible' && (
          <>
            <p><strong>Công thức:</strong> Giá tạm tính tại giao hàng = Giá cơ sở + {Number(contract.marketSharePercentage || 50).toLocaleString('vi-VN')}% × (Giá thị trường lúc giao − Giá thị trường lúc ký). Giá thanh toán cuối cùng được giới hạn từ <strong>{money(contract.floorPrice)}/{priceUnit}</strong> đến <strong>{money(contract.ceilingPrice)}/{priceUnit}</strong>.</p>
            <p>Giá tham chiếu lúc ký: <strong>{money(contract.marketPriceAtSigning)}/{priceUnit}</strong>. Biến động trên 30% phải được hai bên trao đổi trong 03 ngày; nếu không có phụ lục mới thì vẫn áp dụng sàn–trần đã ký.</p>
          </>
        )}
        {pricingMethod === 'market' && <p>Đơn giá cuối cùng được xác định theo nguồn giá thị trường đã thỏa thuận tại kỳ giao hàng, không thấp hơn các điều kiện bắt buộc khác ghi trong hợp đồng/phụ lục.</p>}
        {contract.marketPriceAtDelivery && (
          <p>Giá thị trường được ghi nhận tại kỳ giao: <strong>{money(contract.marketPriceAtDelivery)}/{priceUnit}</strong>. Đơn giá thanh toán cuối: <strong>{money(contract.finalPricePerUnit || contract.marketPriceAtDelivery)}/{priceUnit}</strong>.</p>
        )}
        {pricingMethod !== 'fixed' && (
          <p>Nguồn tham chiếu: <strong>{contract.marketReferenceSource}</strong>; khu vực: <strong>{contract.marketReferenceLocation}</strong>; loại giá: <strong>{contract.marketReferenceType === 'retail' ? 'bán lẻ' : 'bán sỉ'}</strong>; trung bình <strong>{contract.marketAverageDays || 7} ngày</strong>. {contract.priceIncludesTransport ? 'Giá đã gồm vận chuyển.' : 'Giá chưa gồm vận chuyển.'} {contract.priceIncludesTax ? 'Giá đã gồm thuế.' : 'Giá chưa gồm thuế.'}</p>
        )}
        {contract.priceAdjustmentNotes && <p><strong>Quy tắc dự phòng:</strong> {contract.priceAdjustmentNotes}</p>}
      </section>

      <section className="fcd-clause">
        <h2>Điều 3. Thanh toán, phí nền tảng và giao nhận</h2>
        <p>Lịch thanh toán: <strong>{paymentLabel}</strong>. Bên B chuyển trực tiếp tiền hàng cho Bên A bằng đúng mã giao dịch/QR do Farmora tạo. Farmora không giữ tiền hàng.</p>
        <p>Phí nền tảng được ghi nhận tách biệt: doanh nghiệp {COMPANY.BUYER_SERVICE_FEE_RATE}% và nông dân {COMPANY.SELLER_SERVICE_FEE_RATE}% theo khoản thanh toán đã xác nhận. Quyền sở hữu, rủi ro và việc kiểm nhận hàng được xác định theo biên bản giao nhận.</p>
      </section>

      <section className="fcd-clause">
        <h2>Điều 4. Quyền, nghĩa vụ và xử lý vi phạm</h2>
        <p>Mỗi bên phải cung cấp thông tin trung thực, phối hợp giao nhận, bảo quản chứng từ và thông báo sớm sự kiện ảnh hưởng tiến độ. Phạt vi phạm, nếu áp dụng, không vượt quá <strong>8% giá trị phần nghĩa vụ bị vi phạm</strong>. Bồi thường thiệt hại được xác định riêng theo tổn thất thực tế, trực tiếp, quan hệ nhân quả và nghĩa vụ hạn chế tổn thất.</p>
        <p>Sự kiện bất khả kháng được xử lý theo pháp luật và chứng cứ thực tế. Bên bị ảnh hưởng phải thông báo, cung cấp tài liệu và cùng bên còn lại thống nhất lịch thực hiện mới hoặc phụ lục điện tử.</p>
      </section>

      <section className="fcd-clause">
        <h2>Điều 5. Hợp đồng điện tử, chữ ký và tranh chấp</h2>
        <p>Các bên đồng ý sử dụng tài khoản Farmora để giao kết. Nội dung ký được gắn với mã băm SHA-256, thời điểm, tài khoản và dữ liệu kỹ thuật của phiên ký. Sau chữ ký đầu tiên, thay đổi nội dung phải lập đề xuất/phụ lục mới. Chứng cứ điện tử được lưu để có thể truy cập và đối chiếu khi cần.</p>
        <p>Farmora hỗ trợ lưu giữ chứng cứ và đối chiếu dữ liệu, không thay thế cơ quan tài phán. Tranh chấp được ưu tiên thương lượng trong 15 ngày. Nếu không giải quyết được, các bên có quyền đưa vụ việc tới Tòa án có thẩm quyền tại Việt Nam, trừ khi có thỏa thuận trọng tài riêng bằng văn bản.</p>
        {contract.notes && <p><strong>Thỏa thuận bổ sung:</strong> {contract.notes}</p>}
      </section>

      <section className="fcd-evidence">
        <div><span>Mã băm bản hợp đồng</span><code>{hash}</code></div>
        <div><span>Phiên bản xác nhận</span><strong>{contract.signatureVersion || 'farmora-v1'}</strong></div>
      </section>

      <section className="fcd-signatures">
        <SignatureBlock role="BÊN A – BÊN BÁN" name={contract.farmerName || contract.farmer?.name} signed={contract.signedByFarmer} signedAt={contract.farmerSignedAt} />
        <SignatureBlock role="BÊN B – BÊN MUA" name={contract.enterpriseName || contract.enterprise?.name} signed={contract.signedByEnterprise} signedAt={contract.enterpriseSignedAt} />
      </section>

      <footer className="fcd-footer">Mẫu nghiệp vụ do Farmora tạo từ dữ liệu các bên đã cung cấp; các bên chịu trách nhiệm kiểm tra nội dung trước khi ký · {COMPANY.SUPPORT_EMAIL} · {COMPANY.HOTLINE}</footer>
    </article>
  );
});

export default ContractDocument;
