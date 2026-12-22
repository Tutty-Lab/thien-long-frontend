# Thanh toán tại Thiên Long ở Đức

TL-F13-RESEARCH · 22/12/2026 · Đề xuất cho F13 trong `docs/restaurant/wordpress-feature-migration.md`. Chưa kích hoạt cổng thanh toán, chưa thay đổi đơn hay thuế.

## Khuyến nghị

- **Tự đến lấy** — giữ lựa chọn trả khi nhận món nếu quán chấp nhận. Thử thêm Stripe Checkout trên môi trường thử nghiệm cho khách muốn trả trước. Ưu tiên thẻ xác nhận ngay để bếp biết khi nào có thể làm món. Không dùng chuyển khoản chậm cho đơn cần chuẩn bị ngay.
- **Tại bàn** — tiếp tục gọi món theo số bàn, chốt hóa đơn một lần trên máy tính tiền của quán. Không gộp hóa đơn chỉ dựa vào số bàn khách tự nhập. Nếu muốn trả bằng QR, tạo mã theo từng lượt khách, liên kết với hóa đơn còn mở trên máy tính tiền và vô hiệu hóa sau khi trả. Cần xác nhận hệ thống POS đang dùng, cách tách hóa đơn và tiền tip trước khi làm.
- **Đặt bàn** — là yêu cầu giữ chỗ. Chỉ bổ sung đặt cọc sau khi chốt quy định hủy và hoàn tiền.

## Chi phí tham khảo

Phí online công khai trên website Đức. So sánh một giao dịch EUR với thẻ Visa/Mastercard tiêu dùng tiêu chuẩn phát hành trong Khu vực Kinh tế châu Âu. Làm tròn tới cent, chưa tính hoàn tiền, tranh chấp, chuyển đổi tiền hay thỏa thuận riêng.

| Nhà cung cấp | Mức phí | Đơn 20 € | Đơn 40 € |
|---|---|---:|---:|
| [Stripe](https://stripe.com/de/pricing) | 1,5% + 0,25 € | 0,55 € | 0,85 € |
| [Mollie](https://www.mollie.com/de/pricing) | 1,8% + 0,25 € | 0,61 € | 0,97 € |

Ở 500 đơn 20 € mỗi tháng thuộc nhóm thẻ này, chênh lệch khoảng 30 €. Nếu quán đã có tài khoản hoặc máy POS tích hợp Mollie, đối chiếu hợp đồng trước khi chọn. Bảng này không áp dụng cho máy quẹt tại quầy. Chưa xác minh được [biểu phí PayPal Đức](https://www.paypal.com/de/business/paypal-business-fees), cần đối chiếu tài khoản doanh nghiệp nếu quán ưu tiên PayPal.

## Tích hợp Cloudflare

Hiện `src/Storefront.tsx` gửi đơn tự lấy hoặc tại bàn tới `/api/index?action=orders`. Trong `thienlong_backend/api/index.ts`, máy chủ tính lại món, tùy chọn và khuyến mãi, ghi đơn và trả mã cùng tổng tiền. Trạng thái đơn hoàn thành không xác nhận đã thu tiền. Báo cáo hiện chưa đủ để đối soát dòng tiền.

1. Bổ sung lựa chọn trả khi nhận hoặc trả online. Hiển thị rõ giá cuối cùng và thời gian dự kiến. Chỉ hiện các phương thức đã được quán xác nhận.
2. Với trả trước, dùng lại phép tính phía máy chủ. Lưu bản chốt giá bằng cent EUR với mã duy nhất cho lần đặt và hạn thanh toán. Tách trạng thái thanh toán khỏi trạng thái bếp. Chưa đưa vào hàng chờ bếp hay tính doanh số, lượt dùng mã giảm giá khi khách chưa trả.
3. Tạo [Checkout Session](https://docs.stripe.com/payments/accept-a-payment?platform=web&ui=stripe-hosted) trên Worker, gửi khách tới trang thanh toán của Stripe. Không lưu thông tin thẻ. Giữ mã bí mật ở Worker. Không giữ khóa ghi của Durable Object trong lúc gọi nhà cung cấp. Tái sử dụng phiên còn hiệu lực khi khách bấm lại.
4. Pages đã chuyển tiếp `/api/*` tới Worker. Worker hiện chỉ nhận hai đường dẫn API, chuyển nội dung sang JSON rồi mới gọi handler. Cần nhánh webhook riêng **trước khi parse JSON**, xác minh [chữ ký từ nội dung gốc](https://docs.stripe.com/webhooks/signature). Lưu mã sự kiện, đối chiếu tài khoản, phiên, mã đơn, số tiền, EUR và trạng thái thanh toán với nhà cung cấp. Khi đã trả, ghi nhận tiền và chuyển đơn vào bếp đúng một lần kể cả sự kiện lặp hoặc sai thứ tự. Không dựa vào trang khách quay lại. [Hướng dẫn Stripe](https://docs.stripe.com/checkout/fulfillment).
5. Khi chưa nhận webhook, hiển thị “Đang xác nhận thanh toán” và kiểm tra lại bằng mã truy cập riêng của đơn. Giữ giỏ nếu hủy hoặc hết hạn. Khi mất kết nối, tra lại phiên trước khi cho thu lần nữa. Nếu đã thu nhưng quán hết món hoặc đóng cửa, đưa vào danh sách cần xử lý, liên hệ khách và [hoàn về phương thức gốc](https://docs.stripe.com/refunds) theo quy định đã thống nhất.
6. Admin hiển thị trả tại quán, chờ trả, đã trả, hoàn một phần hoặc hoàn hết. Ghi lại người thao tác, số tiền và lý do. Đối chiếu hằng ngày theo giờ Berlin với từng giao dịch, phí và khoản chuyển về ngân hàng. Nếu dùng [Mollie](https://docs.mollie.com/docs/accepting-payments), nhận thông báo rồi lấy trạng thái từ API Mollie trước khi ghi nhận.

## Trước khi mở thật

- Chốt thời điểm nhận đơn, cách xử lý đơn đã trả bị từ chối, phương thức tại quầy, hóa đơn POS, thuế từng món và chính sách hoàn. Đối chiếu với kế toán và người tư vấn pháp lý tại Đức.
- Kiểm tra tổng giá theo [PAngV §3](https://www.gesetze-im-internet.de/pangv_2022/__3.html). Nếu thao tác cuối tạo nghĩa vụ trả tiền thuộc phạm vi [BGB §312j](https://www.gesetze-im-internet.de/bgb/__312j.html), hiển thị thông tin bắt buộc ngay trước nút và dùng “Zahlungspflichtig bestellen” hoặc câu tương đương rõ nghĩa. Rà lại nút “Bestellung bestätigen” hiện có cho đúng thời điểm giao kết. Cập nhật thông báo bảo mật dữ liệu.
- Chạy thử thành công, xác thực ngân hàng, thẻ bị từ chối, bấm hai lần, hủy, hết hạn, mất mạng, webhook trễ/lặp, lệch tổng, hoàn một phần/toàn bộ, mất kết nối POS và trả tại quầy. Nghiệm thu khi mỗi khoản thu chỉ tạo một đơn bếp, không tính nhầm đơn bỏ dở, số tiền khớp báo cáo.
