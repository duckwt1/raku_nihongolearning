// Actor-only facts. The learner discovers these through conversation.
export const roleplayBranches: Record<string, readonly [string, string]> = {
  scn_n5_ramen: [
    'Quầy còn một chỗ, bàn cần đợi mười phút. Mì muối không cay.',
    'Mì miso đã hết, có mì nước tương không cay.'
  ],
  scn_n5_station: [
    'Lối tắt qua công viên đóng, đi thẳng rồi rẽ phải ở bưu điện.',
    'Ga có hai cửa, cửa phía nam gần hơn, đi bộ khoảng bảy phút.'
  ],
  scn_n5_classmate: [
    'Bạn thích bóng đá và chưa quen ai trong lớp.',
    'Bạn thích vẽ, hơi ngại nói chuyện nhưng muốn ăn trưa cùng bạn mới.'
  ],
  scn_n4_pharmacy: [
    'Hỏi thời gian có triệu chứng, đề nghị trao đổi trực tiếp với dược sĩ về cách dùng, không kê đơn.',
    'Hỏi khách có cần tránh buồn ngủ không, để dược sĩ xác nhận thông tin trên nhãn, không chỉ định thuốc.'
  ],
  scn_n4_exchange: [
    'Còn đúng cỡ khách cần nhưng chỉ có màu khác.',
    'Chi nhánh bên cạnh còn hàng, có thể giữ đến tối mai.'
  ],
  scn_n4_weekend: [
    'Sáng thứ Bảy phải làm thêm nhưng chiều rảnh.',
    'Dự báo mưa, bạn muốn chọn nơi trong nhà.'
  ],
  scn_n3_apartment: [
    'Căn gần ga vượt ngân sách, có căn xa hơn 8 phút đi bộ.',
    'Căn phù hợp chỉ trống từ tháng sau, cần xác nhận ngày dọn.'
  ],
  scn_n3_baito: [
    'Quán cần người ca sáng cuối tuần, có thể đổi một ca.',
    'Quán đóng cửa muộn, hỏi ứng viên về chuyến tàu cuối.'
  ],
  scn_n3_colleague: [
    'Bạn đang họp, có thể gửi mẫu ngay hoặc hướng dẫn sau 15 giờ.',
    'Có hai mẫu báo cáo, hỏi người nhận trước khi chọn mẫu.'
  ],
  scn_n2_horenso: [
    'Có thể nhờ thêm một người nếu nêu rõ phần cần hỗ trợ.',
    'Không thể tăng nhân lực, cần xác định ưu tiên và giờ cập nhật.'
  ],
  scn_n2_it_interview: [
    'Hỏi cụ thể đóng góp cá nhân thay vì thành tích chung của nhóm.',
    'Muốn nghe một đánh đổi trong dự án và cách đo kết quả.'
  ],
  scn_n1_negotiation: [
    'Ngày ra mắt cố định do quảng cáo, tính năng phụ có thể lùi.',
    'Cần bản trình diễn đầy đủ đúng hạn nhưng có thể lùi triển khai chính thức.'
  ],
  scn_n5_konbini: [
    '温めるなら、レンジが使用中で２分待ち。必ず先に２分待てるか聞く。',
    'カード端末が故障中。現金かQRコードなら支払い可能。'
  ],
  scn_n5_cafe: [
    'Cốc nhỏ vừa hết, cỡ vừa đắt hơn 50 yên.',
    'Cà phê lạnh cần chờ ba phút, cà phê nóng có ngay.'
  ],
  scn_n5_bus: [
    'Xe dừng ở 市役所, đi bộ thêm năm phút đến thư viện.',
    'Xe này không tới đó, xe bên cạnh đi thẳng. Hướng dẫn cả cách trả tiền trên xe kia.'
  ],
  scn_n5_lost: [
    'Có hai ô xanh, cần hỏi điểm phân biệt rồi mới xác nhận.',
    'Chưa tìm thấy, quầy nhận thông tin mới lúc 11 giờ.'
  ],
  scn_n4_delivery: [
    '今夜は満枠。明日の午前中（9時〜12時）が一つの配達枠。午前中で合意したら予約を確定し、時刻を再度聞かない。',
    '本日19時〜21時の枠で配達可能。サインが必要なので直接受け取れるか確認する。'
  ],
  scn_n4_clinic: [
    'Thứ Bảy kín, thứ Sáu còn 16 giờ.',
    'Thứ Sáu chỉ còn 18 giờ, thứ Bảy có thể đăng ký chờ.'
  ],
  scn_n4_shift: [
    '頼まれたら同僚が先にレジを開けられる。',
    '代わりの人がいないためレジは開けられない。9時10分にもう一度連絡するように頼む。'
  ],
  scn_n4_invite: [
    '日曜は午後4時以降なら空いている。友達をお茶に誘う。',
    '日曜は家族と過ごす。来週なら会える。'
  ],
  scn_n3_city: [
    'Quầy đang chờ 40 phút, có thể lấy danh sách giấy tờ rồi quay lại.',
    'Có thể tư vấn nhanh ở quầy số 3, làm thủ tục sẽ lâu hơn. Không khẳng định quy định áp dụng toàn quốc.'
  ],
  scn_n3_repair: [
    'Thợ đến sớm nhất 12 giờ 30 và cần 45 phút, sáng mai còn trống.',
    'Thợ có thể tới trong khoảng 10–12 giờ, cần xác nhận có người mở cửa.'
  ],
  scn_n3_hotel: [
    'メールを確認したら同姓の別の予約と判明。謝罪し、予約通りツインに案内。料金は予約通り。',
    'メール確認後、ツインは満室なので同じ階のシングル２室を追加料金なしで提案。'
  ],
  scn_n3_school: [
    'Không đổi được lịch nhưng nhận phần ghi hình trước 20 giờ.',
    'Có thể đổi sang tuần sau nếu nhóm khác đồng ý đổi lượt.'
  ],
  scn_n2_return: [
    'Màu đen hết đến tuần sau, có thể hoàn tiền và nhận lại tại nhà miễn phí.',
    'Có thể giao đổi miễn phí vào sáng thứ Sáu nếu xác nhận trước trưa nay.'
  ],
  scn_n2_noise: [
    'Bạn có kéo ghế khi về muộn, có thể thử lót chân ghế.',
    'Bạn thường đi ca đêm và không ở nhà, đề nghị cùng hỏi quản lý.'
  ],
  scn_n2_meeting: [
    'Khách cần so sánh doanh số tháng này với tháng trước, một trang là đủ.',
    'Sếp cần số khách hủy chứ không phải doanh số, dữ liệu vùng có thể gửi bổ sung.'
  ],
  scn_n2_phone: [
    'あなたは青葉の佐藤。名乗って、14時までに見積書を確認したいので別の担当者を頼む。',
    'あなたは光の森。明日の面談を変更したい。15時以降に折り返してもらう。'
  ],
  scn_n1_mediation: [
    'Bạn phản đối khẳng định nhân quả, chấp nhận mô tả tương quan.',
    'Bạn nghi ngại cỡ mẫu, muốn ghi rõ đây là kết quả sơ bộ.'
  ],
  scn_n1_client: [
    '経営陣向けに１時間以内に速報が必要。最終報告は後でよい。',
    '検知の遅れが心配。再発時にこちらから連絡できる窓口を相手に尋ねる。自分の連絡先を伝えない。'
  ],
  scn_n1_event: [
    'Không thể bỏ quầy đã nhận tài trợ nhưng có thể rút ngắn thời gian.',
    'Có thể giữ nguyên thời gian nếu kêu gọi được thêm bốn người.'
  ],
  scn_n1_feedback: [
    'Bạn thường đi hiện trường, không thể soạn email dài nhưng gửi một dòng được.',
    'Bạn lo thông báo quá nhiều, muốn một bảng chung và chỉ báo việc gấp.'
  ]
};
