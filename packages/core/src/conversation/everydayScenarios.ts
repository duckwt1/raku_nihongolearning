import type { ConversationScenario } from './schemas.js';

export const EVERYDAY_SCENARIOS: ConversationScenario[] = [
  {
    "id": "scn_n5_konbini",
    "jlpt": "N5",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Mua cơm hộp ở cửa hàng tiện lợi",
    "titleJp": "コンビニでお弁当を買う",
    "aiRoleVi": "Thu ngân",
    "aiRoleJp": "コンビニの店員",
    "userRoleVi": "Khách mua cơm trưa",
    "settingVi": "Bạn mua cơm hộp và trà, có túi riêng nhưng cần đũa. Bạn sắp lên tàu.",
    "starterJp": "お弁当、温めますか。",
    "starterReading": "おべんとう、あたためますか。",
    "starterVi": "Anh chị có muốn hâm nóng cơm không ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Trả lời có hâm cơm không",
        "hintJp": "はい、お願いします。"
      },
      {
        "id": "m2",
        "titleVi": "Nói không cần túi và xin đũa",
        "hintJp": "袋はいいです。お箸をください。"
      },
      {
        "id": "m3",
        "titleVi": "Chọn cách trả tiền",
        "hintJp": "現金で払います。"
      }
    ]
  },
  {
    "id": "scn_n5_cafe",
    "jlpt": "N5",
    "category": "dining",
    "politeness": "polite",
    "titleVi": "Mua cà phê mang đi",
    "titleJp": "カフェでテイクアウト",
    "aiRoleVi": "Nhân viên quán",
    "aiRoleJp": "カフェの店員",
    "userRoleVi": "Khách đi làm",
    "settingVi": "Bạn còn năm phút trước giờ làm. Bạn muốn một cốc cà phê lạnh cỡ nhỏ, không đường.",
    "starterJp": "店内でお召し上がりですか。",
    "starterReading": "てんないでおめしあがりですか。",
    "starterVi": "Anh chị dùng tại quán ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nói muốn mang đi",
        "hintJp": "持ち帰りで。"
      },
      {
        "id": "m2",
        "titleVi": "Gọi đồ uống và chọn cỡ",
        "hintJp": "小さいアイスコーヒーを一つください。"
      },
      {
        "id": "m3",
        "titleVi": "Nói không lấy đường",
        "hintJp": "砂糖はいりません。"
      }
    ]
  },
  {
    "id": "scn_n5_bus",
    "jlpt": "N5",
    "category": "travel",
    "politeness": "polite",
    "titleVi": "Hỏi bác tài trước khi lên xe",
    "titleJp": "バスの行き先を確かめる",
    "aiRoleVi": "Tài xế xe buýt",
    "aiRoleJp": "バスの運転手",
    "userRoleVi": "Hành khách",
    "settingVi": "Bạn đứng trước cửa xe, muốn đến thư viện thành phố trước 10 giờ và chỉ mang tiền mặt.",
    "starterJp": "はい、どちらまでですか。",
    "starterReading": "はい、どちらまでですか。",
    "starterVi": "Vâng, bạn đi đến đâu?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nói điểm đến",
        "hintJp": "市立図書館までです。"
      },
      {
        "id": "m2",
        "titleVi": "Hỏi tên bến cần xuống",
        "hintJp": "どこで降りますか。"
      },
      {
        "id": "m3",
        "titleVi": "Hỏi cách trả tiền mặt",
        "hintJp": "現金はいつ払いますか。"
      }
    ]
  },
  {
    "id": "scn_n5_lost",
    "jlpt": "N5",
    "category": "travel",
    "politeness": "polite",
    "titleVi": "Tìm ô bỏ quên trên tàu",
    "titleJp": "電車に傘を忘れた",
    "aiRoleVi": "Nhân viên nhà ga",
    "aiRoleJp": "駅員",
    "userRoleVi": "Người bị mất ô",
    "settingVi": "Lúc 8 giờ bạn xuống tàu từ Ueno và để quên chiếc ô xanh có dây màu trắng.",
    "starterJp": "何をお忘れですか。",
    "starterReading": "なにをおわすれですか。",
    "starterVi": "Bạn để quên đồ gì vậy?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Mô tả chiếc ô",
        "hintJp": "青い傘です。白いひもがあります。"
      },
      {
        "id": "m2",
        "titleVi": "Nói chuyến tàu và thời gian",
        "hintJp": "上野から来ました。八時に降りました。"
      },
      {
        "id": "m3",
        "titleVi": "Hỏi khi nào có thể nhận hoặc hỏi lại",
        "hintJp": "いつ来ればいいですか。"
      }
    ]
  },
  {
    "id": "scn_n4_delivery",
    "jlpt": "N4",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Gọi hẹn giao lại bưu kiện",
    "titleJp": "再配達を頼む",
    "aiRoleVi": "Nhân viên tổng đài giao hàng",
    "aiRoleJp": "配送会社の受付担当",
    "userRoleVi": "Người nhận hàng",
    "settingVi": "Bạn có phiếu báo vắng nhà số mẫu 1234. Bạn về sau 19 giờ hôm nay và ở nhà sáng mai.",
    "starterJp": "お電話ありがとうございます。再配達のご依頼ですか。",
    "starterReading": "おでんわありがとうございます。さいはいたつのごいらいですか。",
    "starterVi": "Cảm ơn bạn đã gọi. Bạn muốn hẹn giao lại phải không ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nêu yêu cầu và mã mẫu",
        "hintJp": "再配達をお願いします。番号は一二三四です。"
      },
      {
        "id": "m2",
        "titleVi": "Nêu giờ có nhà",
        "hintJp": "今日は七時以降なら家にいます。"
      },
      {
        "id": "m3",
        "titleVi": "Chốt ngày và khung giờ nhận",
        "hintJp": "では、明日の午前中にお願いします。"
      }
    ]
  },
  {
    "id": "scn_n4_clinic",
    "jlpt": "N4",
    "category": "health",
    "politeness": "polite",
    "titleVi": "Đổi lịch khám qua điện thoại",
    "titleJp": "診察の予約を変更する",
    "aiRoleVi": "Lễ tân phòng khám",
    "aiRoleJp": "クリニックの受付",
    "userRoleVi": "Người đặt lịch",
    "settingVi": "Bạn có hẹn thứ Tư lúc 15 giờ dưới tên mẫu リン. Bạn bận học, có thể đến thứ Sáu hoặc sáng thứ Bảy.",
    "starterJp": "はい、さくらクリニックです。",
    "starterReading": "はい、さくらくりにっくです。",
    "starterVi": "A lô, phòng khám Sakura xin nghe.",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nêu tên mẫu và lịch hiện tại",
        "hintJp": "水曜の三時に予約したリンです。"
      },
      {
        "id": "m2",
        "titleVi": "Xin đổi lịch và nêu ngày rảnh",
        "hintJp": "金曜か土曜の午前に変更できますか。"
      },
      {
        "id": "m3",
        "titleVi": "Nhắc lại lịch mới hoặc cách liên hệ lại",
        "hintJp": "では、金曜の四時ですね。"
      }
    ]
  },
  {
    "id": "scn_n4_shift",
    "jlpt": "N4",
    "category": "work",
    "politeness": "polite",
    "titleVi": "Báo đi muộn vì tàu trễ",
    "titleJp": "電車の遅れを職場に連絡する",
    "aiRoleVi": "Ca trưởng",
    "aiRoleJp": "シフトリーダー",
    "userRoleVi": "Nhân viên làm thêm",
    "settingVi": "Ca của bạn bắt đầu lúc 9 giờ. Tàu vừa dừng, bạn dự kiến đến lúc 9 giờ 20. Bạn phụ trách mở quầy.",
    "starterJp": "おはようございます。今、どの辺ですか。",
    "starterReading": "おはようございます。いま、どのへんですか。",
    "starterVi": "Chào buổi sáng. Bạn đang ở khoảng đâu rồi?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Xin lỗi và giải thích lý do",
        "hintJp": "すみません、電車が遅れています。"
      },
      {
        "id": "m2",
        "titleVi": "Ước lượng giờ đến",
        "hintJp": "九時二十分ごろに着きそうです。"
      },
      {
        "id": "m3",
        "titleVi": "Thống nhất việc mở quầy hoặc lần báo tiếp theo",
        "hintJp": "先にレジを開けていただけますか。"
      }
    ]
  },
  {
    "id": "scn_n4_invite",
    "jlpt": "N4",
    "category": "campus",
    "politeness": "casual",
    "titleVi": "Từ chối lời rủ mà vẫn giữ hẹn",
    "titleJp": "友達の誘いを断る",
    "aiRoleVi": "Bạn cùng lớp",
    "aiRoleJp": "クラスメート",
    "userRoleVi": "Bạn thân",
    "settingVi": "Bạn phải làm thêm tối nay nhưng muốn gặp bạn ấy vào chiều Chủ nhật. Hai người nhắn qua LINE.",
    "starterJp": "今日の夜、みんなでカラオケ行かない？",
    "starterReading": "きょうのよる、みんなでからおけいかない？",
    "starterVi": "Tối nay đi karaoke với cả nhóm không?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Cảm ơn và từ chối nhẹ nhàng",
        "hintJp": "誘ってくれてありがとう。今日はちょっと…。"
      },
      {
        "id": "m2",
        "titleVi": "Giải thích ngắn gọn",
        "hintJp": "夜はバイトなんだ。"
      },
      {
        "id": "m3",
        "titleVi": "Đề xuất dịp khác và chốt cách liên lạc",
        "hintJp": "日曜の午後はどう？また連絡するね。"
      }
    ]
  },
  {
    "id": "scn_n3_city",
    "jlpt": "N3",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Hỏi thủ tục chuyển địa chỉ ở tòa thị chính",
    "titleJp": "市役所で住所変更の相談をする",
    "aiRoleVi": "Nhân viên hướng dẫn",
    "aiRoleJp": "市役所の案内係",
    "userRoleVi": "Cư dân mới chuyển nhà",
    "settingVi": "Bạn vừa chuyển nhà trong cùng thành phố. Bạn chỉ có 30 phút nghỉ trưa và chưa chắc mình mang đủ giấy tờ.",
    "starterJp": "本日はどのようなご用件でしょうか。",
    "starterReading": "ほんじつはどのようなごようけんでしょうか。",
    "starterVi": "Hôm nay anh chị cần làm thủ tục gì ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nêu rõ chuyển trong cùng thành phố",
        "hintJp": "市内で引っ越したので、住所を変更したいんですが。"
      },
      {
        "id": "m2",
        "titleVi": "Hỏi cần chuẩn bị gì",
        "hintJp": "必要な持ち物を教えていただけますか。"
      },
      {
        "id": "m3",
        "titleVi": "Xác nhận quầy và thời điểm quay lại",
        "hintJp": "午後もこちらの窓口でいいですか。"
      }
    ]
  },
  {
    "id": "scn_n3_repair",
    "jlpt": "N3",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Báo rò nước với công ty quản lý nhà",
    "titleJp": "管理会社に水漏れを連絡する",
    "aiRoleVi": "Nhân viên quản lý nhà",
    "aiRoleJp": "管理会社の担当者",
    "userRoleVi": "Người thuê nhà",
    "settingVi": "Từ sáng nay dưới bồn rửa bếp phòng 203 bị nhỏ nước. Bạn đi làm lúc 13 giờ, muốn có người đến kiểm tra khi bạn ở nhà.",
    "starterJp": "お電話ありがとうございます。どのようなご用件ですか。",
    "starterReading": "おでんわありがとうございます。どのようなごようけんですか。",
    "starterVi": "Cảm ơn bạn đã gọi. Bạn cần hỗ trợ việc gì ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Mô tả vị trí và thời điểm xảy ra",
        "hintJp": "今朝から台所の流しの下で水が漏れています。"
      },
      {
        "id": "m2",
        "titleVi": "Nêu lúc có thể cho thợ vào",
        "hintJp": "一時までなら立ち会えます。"
      },
      {
        "id": "m3",
        "titleVi": "Chốt lịch và cách báo trước",
        "hintJp": "来る前に電話をいただけますか。"
      }
    ]
  },
  {
    "id": "scn_n3_hotel",
    "jlpt": "N3",
    "category": "travel",
    "politeness": "polite",
    "titleVi": "Đặt phòng hai người nhưng hệ thống ghi một",
    "titleJp": "ホテルの予約内容を確認する",
    "aiRoleVi": "Lễ tân khách sạn",
    "aiRoleJp": "ホテルのフロント係",
    "userRoleVi": "Khách nhận phòng",
    "settingVi": "Bạn đến lúc 22 giờ cùng một người bạn. Email đặt phòng ghi hai người, hai giường. Bạn muốn biết chi phí trước khi đổi.",
    "starterJp": "ご予約は一名様で承っておりますが、お連れ様もご宿泊ですか。",
    "starterReading": "ごよやくはいちめいさまでうけたまわっておりますが、おつれさまもごしゅくはくですか。",
    "starterVi": "Hệ thống ghi một khách. Người đi cùng cũng ở lại phải không ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nêu khác biệt và đề nghị kiểm tra email",
        "hintJp": "確認メールには二名と書いてあるんですが。"
      },
      {
        "id": "m2",
        "titleVi": "Hỏi loại phòng và phụ phí",
        "hintJp": "ツインにすると追加料金はかかりますか。"
      },
      {
        "id": "m3",
        "titleVi": "Chọn phương án hoặc yêu cầu kiểm tra thêm",
        "hintJp": "その条件なら、そちらでお願いします。"
      }
    ]
  },
  {
    "id": "scn_n3_school",
    "jlpt": "N3",
    "category": "campus",
    "politeness": "polite",
    "titleVi": "Xin nộp bù bài thuyết trình nhóm",
    "titleJp": "グループ発表の延期を相談する",
    "aiRoleVi": "Giảng viên",
    "aiRoleJp": "ゼミの先生",
    "userRoleVi": "Đại diện nhóm",
    "settingVi": "Một thành viên vắng mặt trước buổi thuyết trình ngày mai. Bạn đã làm xong phần của mình và muốn nhóm được trình bày đủ.",
    "starterJp": "明日の発表について、相談があるそうですね。",
    "starterReading": "あしたのはっぴょうについて、そうだんがあるそうですね。",
    "starterVi": "Nghe nói em có việc muốn trao đổi về bài trình bày ngày mai.",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nêu trở ngại và tiến độ thật",
        "hintJp": "一人参加できなくなりましたが、資料はできています。"
      },
      {
        "id": "m2",
        "titleVi": "Đề nghị phương án thay thế",
        "hintJp": "欠席する人の分だけ動画でもいいでしょうか。"
      },
      {
        "id": "m3",
        "titleVi": "Chốt phần việc và hạn gửi",
        "hintJp": "今日中に私が資料を送ります。"
      }
    ]
  },
  {
    "id": "scn_n2_return",
    "jlpt": "N2",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Khiếu nại đơn hàng bị giao sai",
    "titleJp": "誤配送について問い合わせる",
    "aiRoleVi": "Nhân viên chăm sóc khách hàng",
    "aiRoleJp": "通販の担当者",
    "userRoleVi": "Người mua hàng",
    "settingVi": "Bạn đặt tai nghe màu đen làm quà tặng thứ Sáu nhưng nhận màu trắng. Bạn đã mở hộp ngoài, sản phẩm còn nguyên niêm phong.",
    "starterJp": "お問い合わせの件ですが、届いた商品の状態を伺えますか。",
    "starterReading": "おといあわせのけんですが、とどいたしょうひんのじょうたいをうかがえますか。",
    "starterVi": "Bạn cho biết tình trạng món hàng khi nhận được không ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Phân biệt lỗi giao hàng với đổi ý",
        "hintJp": "黒を注文したのに白が届きました。"
      },
      {
        "id": "m2",
        "titleVi": "Hỏi thời gian đổi và phí gửi lại",
        "hintJp": "金曜までに交換できますか。送料はどちらの負担ですか。"
      },
      {
        "id": "m3",
        "titleVi": "Chốt đổi hoặc hoàn tiền và cách trả hàng",
        "hintJp": "では、集荷の手配をお願いします。"
      }
    ]
  },
  {
    "id": "scn_n2_noise",
    "jlpt": "N2",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Trao đổi với hàng xóm về tiếng ồn",
    "titleJp": "夜の騒音について話し合う",
    "aiRoleVi": "Hàng xóm tầng trên",
    "aiRoleJp": "上の階の住人",
    "userRoleVi": "Người sống ở tầng dưới",
    "settingVi": "Sau 23 giờ thường có tiếng kéo đồ. Bạn chưa chắc âm thanh từ đâu và muốn trao đổi mà không đổ lỗi.",
    "starterJp": "こんばんは。どうかされましたか。",
    "starterReading": "こんばんは。どうかされましたか。",
    "starterVi": "Chào anh chị. Có chuyện gì vậy ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Mô tả thời gian và âm thanh một cách trung lập",
        "hintJp": "夜十一時過ぎに何かを引きずるような音がするんです。"
      },
      {
        "id": "m2",
        "titleVi": "Hỏi xem họ có nhận thấy gì không",
        "hintJp": "何か心当たりはありますか。"
      },
      {
        "id": "m3",
        "titleVi": "Thống nhất một cách thử hoặc bước tiếp theo",
        "hintJp": "数日様子を見て、またご相談してもいいでしょうか。"
      }
    ]
  },
  {
    "id": "scn_n2_meeting",
    "jlpt": "N2",
    "category": "work",
    "politeness": "keigo",
    "titleVi": "Xin làm rõ yêu cầu mơ hồ trong cuộc họp",
    "titleJp": "会議で依頼の範囲を確認する",
    "aiRoleVi": "Trưởng dự án",
    "aiRoleJp": "プロジェクト責任者",
    "userRoleVi": "Thành viên dự án",
    "settingVi": "Sếp vừa nhờ tổng hợp số liệu trước cuộc họp khách hàng lúc 14 giờ. Bạn còn hai giờ và chưa biết phạm vi báo cáo.",
    "starterJp": "例の数字、午後の打ち合わせまでにざっとまとめてもらえますか。",
    "starterReading": "れいのすうじ、ごごのうちあわせまでにざっとまとめてもらえますか。",
    "starterVi": "Bạn tổng hợp nhanh mấy số liệu đó trước buổi họp chiều được không?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Làm rõ số liệu cần ưu tiên",
        "hintJp": "例の数字というのは、今月の売上のことでしょうか。"
      },
      {
        "id": "m2",
        "titleVi": "Đề nghị phạm vi khả thi",
        "hintJp": "まず全体の傾向だけでもよろしいでしょうか。"
      },
      {
        "id": "m3",
        "titleVi": "Xác nhận thời hạn và người nhận",
        "hintJp": "では、一時半までに部長宛てにお送りします。"
      }
    ]
  },
  {
    "id": "scn_n2_phone",
    "jlpt": "N2",
    "category": "work",
    "politeness": "keigo",
    "titleVi": "Nhận điện thoại khi đồng nghiệp đi vắng",
    "titleJp": "不在の担当者への電話を取り次ぐ",
    "aiRoleVi": "Khách hàng đang vội",
    "aiRoleJp": "取引先の担当者",
    "userRoleVi": "Người trực điện thoại",
    "settingVi": "Đồng nghiệp Tanaka đang họp đến 15 giờ. Bạn có thể ghi lời nhắn hoặc chuyển cho người khác, không tự cam kết thay.",
    "starterJp": "お世話になっております。田中さんはいらっしゃいますか。",
    "starterReading": "おせわになっております。たなかさんはいらっしゃいますか。",
    "starterVi": "Chào anh chị, cho tôi gặp anh Tanaka được không ạ?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Báo đồng nghiệp đi vắng đúng phép lịch sự",
        "hintJp": "申し訳ございません。田中はただいま席を外しております。"
      },
      {
        "id": "m2",
        "titleVi": "Hỏi tên và nội dung cần nhắn",
        "hintJp": "恐れ入りますが、お名前とご用件を伺えますか。"
      },
      {
        "id": "m3",
        "titleVi": "Xác nhận cách xử lý và mốc thời gian",
        "hintJp": "三時以降に折り返すよう申し伝えます。"
      }
    ]
  },
  {
    "id": "scn_n1_mediation",
    "jlpt": "N1",
    "category": "campus",
    "politeness": "polite",
    "titleVi": "Hòa giải bất đồng trong nhóm nghiên cứu",
    "titleJp": "共同研究で意見の対立を調整する",
    "aiRoleVi": "Đồng tác giả",
    "aiRoleJp": "共同研究者",
    "userRoleVi": "Điều phối viên nhóm",
    "settingVi": "Hạn nộp tóm tắt còn hai ngày. Một cộng sự muốn rút tên vì cho rằng kết luận vượt quá dữ liệu.",
    "starterJp": "この結論のままなら、共著者として名前を出すのは難しいです。",
    "starterReading": "このけつろんのままなら、きょうちょしゃとしてなまえをだすのはむずかしいです。",
    "starterVi": "Nếu giữ nguyên kết luận này thì tôi khó có thể đứng tên đồng tác giả.",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Ghi nhận lo ngại và hỏi điểm gây tranh cãi",
        "hintJp": "特にどの表現が気になっていらっしゃいますか。"
      },
      {
        "id": "m2",
        "titleVi": "Đề xuất giới hạn kết luận hoặc hoãn nộp",
        "hintJp": "因果関係ではなく、相関にとどめるのはいかがでしょう。"
      },
      {
        "id": "m3",
        "titleVi": "Chốt bước duyệt trước khi nộp",
        "hintJp": "全員の了承を得てから提出しましょう。"
      }
    ]
  },
  {
    "id": "scn_n1_client",
    "jlpt": "N1",
    "category": "work",
    "politeness": "keigo",
    "titleVi": "Khôi phục niềm tin sau sự cố dịch vụ",
    "titleJp": "障害後の顧客説明を行う",
    "aiRoleVi": "Khách hàng doanh nghiệp",
    "aiRoleJp": "取引先の責任者",
    "userRoleVi": "Quản lý phụ trách khách hàng",
    "settingVi": "Dịch vụ gián đoạn 40 phút, hiện đã khôi phục. Nguyên nhân chưa được xác minh. Khách cần báo cáo cho ban giám đốc.",
    "starterJp": "復旧したのは分かりましたが、同じことが起きないと言い切れますか。",
    "starterReading": "ふっきゅうしたのはわかりましたが、おなじことがおきないといいきれますか。",
    "starterVi": "Tôi hiểu là đã khôi phục, nhưng anh chị có dám chắc sẽ không tái diễn không?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Xin lỗi và phân biệt dữ kiện với giả thuyết",
        "hintJp": "ご迷惑をおかけしました。原因は現在調査中です。"
      },
      {
        "id": "m2",
        "titleVi": "Đề xuất biện pháp tạm thời có thể thực hiện",
        "hintJp": "当面は監視体制を強化いたします。"
      },
      {
        "id": "m3",
        "titleVi": "Hẹn thời điểm và nội dung báo cáo tiếp theo",
        "hintJp": "本日中に判明した範囲で第一報をお送りします。"
      }
    ]
  },
  {
    "id": "scn_n1_event",
    "jlpt": "N1",
    "category": "daily",
    "politeness": "polite",
    "titleVi": "Thương lượng thay đổi kế hoạch lễ hội khu phố",
    "titleJp": "町内会で行事の見直しを提案する",
    "aiRoleVi": "Đại diện hội khu phố",
    "aiRoleJp": "町内会長",
    "userRoleVi": "Tình nguyện viên",
    "settingVi": "Lễ hội năm nay thiếu một nửa số người trực. Bạn muốn giảm việc mà vẫn giữ hoạt động chính cho trẻ em.",
    "starterJp": "毎年楽しみにしている方も多いですし、縮小には抵抗があるんです。",
    "starterReading": "まいとしたのしみにしているかたもおおいですし、しゅくしょうにはていこうがあるんです。",
    "starterVi": "Nhiều người năm nào cũng mong chờ nên tôi ngại thu hẹp quy mô.",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Công nhận giá trị của hoạt động",
        "hintJp": "皆さんの期待には私も応えたいと思っています。"
      },
      {
        "id": "m2",
        "titleVi": "Đề xuất cách giảm tải cụ thể",
        "hintJp": "出店を減らす代わりに、子どもの企画を残しませんか。"
      },
      {
        "id": "m3",
        "titleVi": "Thống nhất cách lấy ý kiến và phân công",
        "hintJp": "私が案をまとめて次の会合で共有します。"
      }
    ]
  },
  {
    "id": "scn_n1_feedback",
    "jlpt": "N1",
    "category": "work",
    "politeness": "polite",
    "titleVi": "Góp ý kín với đồng nghiệp nhiều kinh nghiệm",
    "titleJp": "先輩に改善を提案する",
    "aiRoleVi": "Đồng nghiệp lâu năm",
    "aiRoleJp": "他部署の先輩",
    "userRoleVi": "Người phụ trách phối hợp",
    "settingVi": "Hai lần gần đây thay đổi được báo qua lời nói khiến nhóm bạn dùng nhầm phiên bản. Bạn muốn thống nhất cách ghi nhận mà vẫn giữ quan hệ.",
    "starterJp": "わざわざ二人で話したいって、何かありましたか。",
    "starterReading": "わざわざふたりではなしたいって、なにかありましたか。",
    "starterVi": "Có việc gì mà bạn muốn gặp riêng tôi vậy?",
    "missions": [
      {
        "id": "m1",
        "titleVi": "Nêu sự việc và tác động thay vì quy lỗi",
        "hintJp": "変更が共有されず、旧版で作業が進んでしまいました。"
      },
      {
        "id": "m2",
        "titleVi": "Tìm hiểu trở ngại và đề xuất cách ít tốn công",
        "hintJp": "変更点だけチャットに残すのはどうでしょう。"
      },
      {
        "id": "m3",
        "titleVi": "Chốt thời gian thử và cách đánh giá",
        "hintJp": "二週間試して、負担がないか振り返りませんか。"
      }
    ]
  }
];
