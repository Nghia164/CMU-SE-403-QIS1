#!/usr/bin/env python3
"""Sinh dữ liệu trình diễn (showcase) cho MASM: người dùng, tin đăng, đơn hàng, đánh giá, tin nhắn, báo cáo, thông báo...

Kết quả:
  backend/internal/store/seeddata/showcase.json   (được nhúng vào backend, nạp bởi store.SeedShowcase)
  backend/internal/devmedia/seed/*.jpg            (ảnh sản phẩm minh họa và ảnh thu nhỏ; nhúng vào binary backend)

Chạy lại cho ra đúng cùng kết quả (hạt giống cố định). Ảnh là minh họa dựng từ biểu tượng Lucide (giấy phép ISC),
KHÔNG phải ảnh chụp thật; thay bằng ảnh thật khi có. Thời gian lưu dạng "số phút trước lúc nạp dữ liệu".

  python tools/seed/gen_showcase.py            # sinh JSON và ảnh
  python tools/seed/gen_showcase.py --no-images
"""
import argparse, json, os, random, re, sys, unicodedata, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from catalog import CATALOG, SELLERS, HO, DEM_NAM, DEM_NU, TEN_NAM, TEN_NU, NOI_O, DUONG  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_JSON = os.path.join(ROOT, 'backend', 'internal', 'store', 'seeddata', 'showcase.json')
OUT_IMG = os.path.join(ROOT, 'backend', 'internal', 'devmedia', 'seed')
ICON_DIR = os.path.join(ROOT, 'frontend', 'mobile', 'node_modules', 'lucide-react-native', 'dist', 'esm', 'icons')

rng = random.Random(20261202)
DAY = 1440  # phút


# ------------------------------------------------------------------ tiện ích
def slug(s):
    s = unicodedata.normalize('NFD', s.replace('đ', 'd').replace('Đ', 'D'))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '', s.lower())


def rid(prefix, n=10, upper=False):
    al = '0123456789abcdefghijklmnopqrstuvwxyz'
    s = ''.join(rng.choice(al) for _ in range(n))
    return prefix + (s.upper() if upper else s)


def pick(xs):
    return xs[rng.randrange(len(xs))]


def wpick(pairs):
    tot = sum(w for _, w in pairs)
    x = rng.random() * tot
    for v, w in pairs:
        x -= w
        if x <= 0:
            return v
    return pairs[-1][0]


def round_price(v):
    step = 5000 if v < 400000 else 10000 if v < 5_000_000 else 50000
    return max(step, int(round(v / step) * step))


# ------------------------------------------------------------------ người dùng
def make_users():
    users, used = [], set()

    def email(name):
        parts = name.split()
        base = slug(parts[-1]) + '.' + slug(parts[0])
        e, k = base, 1
        while e in used:
            k += 1
            e = f'{base}{k}'
        used.add(e)
        return e + '@demo.masm.vn'

    def phone():
        return '0900000' + ''.join(str(rng.randrange(10)) for _ in range(3))

    for name, loc, bio, days, cats in SELLERS:
        users.append(dict(id=rid('u_'), name=name, email=email(name), role='seller', status='active', age_days=days,
                          phone=phone(), address=f'{rng.randint(3, 240)} {pick(DUONG)}, {loc}', bio=bio, loc=loc, cats=cats))
    names = set(u['name'] for u in users)
    while len([u for u in users if u['role'] == 'buyer']) < 44:
        nu = rng.random() < 0.5
        name = f"{pick(HO)} {pick(DEM_NU if nu else DEM_NAM)} {pick(TEN_NU if nu else TEN_NAM)}"
        if name in names:
            continue
        names.add(name)
        loc = pick(NOI_O)
        users.append(dict(id=rid('u_'), name=name, email=email(name), role='buyer', status='active',
                          age_days=int(rng.uniform(6, 270)), phone=phone(), address=f'{rng.randint(3, 240)} {pick(DUONG)}, {loc}', bio='', loc=loc, cats=[]))
    buyers = [u for u in users if u['role'] == 'buyer']
    for u in rng.sample(buyers, 2):
        u['status'] = 'locked'
    return users


# ------------------------------------------------------------------ mô tả tin
COND_W = [('Mới', 4), ('Như mới', 28), ('Tốt', 40), ('Khá', 22), ('Cũ', 6)]
COND_F = {'Mới': 1.1, 'Như mới': 1.0, 'Tốt': 0.94, 'Khá': 0.85, 'Cũ': 0.72}
INTRO = {
    'Mới': ['Hàng mới 99%, bóc hộp kiểm tra rồi để đó chưa dùng.', 'Mới mua chưa sử dụng, còn nguyên tem và phụ kiện.'],
    'Như mới': ['Dùng rất ít, gần như không có dấu hiệu sử dụng.', 'Mua về dùng vài lần, giữ gìn kỹ nên còn rất mới.', 'Máy đẹp như mới, không trầy xước đáng kể.'],
    'Tốt': ['Dùng bình thường, hoạt động ổn định, ngoại hình còn đẹp.', 'Sản phẩm tình trạng tốt, đã kiểm tra mọi chức năng.', 'Dùng cẩn thận nên còn tốt, chỉ có vài dấu hiệu sử dụng nhỏ.'],
    'Khá': ['Có vài vết xước nhỏ do sử dụng nhưng hoạt động hoàn toàn bình thường.', 'Ngoại hình có dấu hiệu sử dụng, chức năng vẫn tốt, giá mềm cho bạn nào cần dùng.'],
    'Cũ': ['Đã dùng lâu nên có trầy xước và cũ màu, chức năng vẫn chạy tốt. Giá đã giảm sâu.', 'Hàng cũ, bán giá rẻ cho bạn nào cần dùng tạm hoặc làm đồ phụ.'],
}
REASON = ['Mình nâng cấp lên đời mới nên nhượng lại.', 'Chuyển nhà nên cần thanh lý gọn.', 'Ít dùng nên bán lại cho bạn nào cần.',
          'Đi công tác dài ngày nên không còn nhu cầu.', 'Dọn lại đồ trong nhà nên bán bớt.', 'Có đồ mới rồi nên bán lại giá tốt.']
EXTRA = {
    'dien-tu': ['Đầy đủ phụ kiện theo máy, có hộp.', 'Có thể test thoải mái khi nhận hàng, đổi trả trong 3 ngày nếu lỗi do người bán.', 'Đã kiểm tra pin, loa, mic và cảm ứng đều tốt.',
                'Không root, không sửa chữa, máy zin.', 'Bao test, kèm sạc và cáp.'],
    'xe': ['Giấy tờ đầy đủ, chính chủ, hỗ trợ sang tên.', 'Đã bảo dưỡng định kỳ, thay nhớt gần đây.', 'Xe chạy êm, máy khỏe, không đâm đụng, không ngập nước.',
           'Bao test máy, có thể thương lượng nhẹ.'],
    'nha': ['Đồ gia dụng vệ sinh sạch sẽ, hoạt động bình thường.', 'Hàng cồng kềnh, bạn xem kỹ kích thước trước khi đặt.', 'Đã kiểm tra điện, chạy êm.',
            'Có thể hỗ trợ ship nội thành.'],
    'thoi-trang': ['Giặt sạch, không bung chỉ, không phai màu.', 'Hàng chính hãng, có thể chụp thêm tem mác nếu bạn cần.', 'Size đúng như mô tả, bạn tham khảo số đo trong ảnh.',
                   'Chụp ảnh thật, không chỉnh màu.'],
    'sach': ['Sách còn nguyên, không rách, không ghi chú.', 'Gáy sách đẹp, giấy không ố vàng.', 'Có thể bán lẻ từng cuốn, nhắn mình để biết giá.',
             'Gói cẩn thận bằng xốp và bìa cứng.'],
    'khac': ['Còn hoạt động tốt, đã vệ sinh sạch sẽ.', 'Đầy đủ phụ kiện như hình.', 'Bán lại vì ít có thời gian sử dụng.', 'Có thể thương lượng nếu lấy nhanh.'],
}
CLOSING = ['Nhận ship toàn quốc, kiểm tra kỹ trước khi đặt giúp mình nhé.', 'Bạn nhắn tin để xem thêm ảnh và video thực tế.', 'Giao nhanh trong ngày với khu vực nội thành.',
           'Ưu tiên bạn nào chốt sớm, mình đóng gói cẩn thận.']
TAGS = {
    'dien-tu': ['dienthoai', 'laptop', 'congnghe', 'dodientu', 'chinhhang'], 'xe': ['xemay', 'xedap', 'phuot', 'chinhchu', 'giayto'],
    'nha': ['giadung', 'noithat', 'thanhly', 'nhacua', 'tietkiemdien'], 'thoi-trang': ['thoitrang', 'secondhand', 'hanghieu', 'phukien', 'likenew'],
    'sach': ['sach', 'truyen', 'giaotrinh', 'thanhly', 'sachcu'], 'khac': ['dodunggiadinh', 'thethao', 'nhaccu', 'dochoi', 'thanhly'],
}


def describe(cat, title, cond, ai):
    parts = [pick(INTRO[cond]), pick(EXTRA[cat]), pick(REASON), pick(CLOSING)]
    if ai:
        return f"Tình trạng: {cond}. {parts[0]} {parts[1]} Lý do bán: {parts[2][0].lower() + parts[2][1:]} {parts[3]}"
    return ' '.join(parts)


def hashtags(cat, title):
    first = slug(title.split()[0]) or 'hang'
    words = [first] + rng.sample(TAGS[cat], 3)
    return ['#' + w for w in dict.fromkeys(words)][:5]


# ------------------------------------------------------------------ tin đăng
def make_listings(users):
    sellers = [u for u in users if u['role'] == 'seller']
    by_cat = {}
    for u in sellers:
        for c in u['cats']:
            by_cat.setdefault(c, []).append(u)
    items = list(CATALOG)
    n = len(items)
    kinds = ['removed'] * 7 + ['hidden'] * 7 + ['sold'] * 52
    kinds += ['active'] * (n - len(kinds))
    rng.shuffle(kinds)
    out = []
    for (cat, icon, title, price_k, orig_k), kind in zip(items, kinds):
        seller = pick(by_cat[cat])
        cond = wpick(COND_W)
        price = round_price(price_k * 1000 * COND_F[cond] * rng.uniform(0.92, 1.08))
        orig = orig_k * 1000 if orig_k else 0
        if not orig and cat in ('dien-tu', 'thoi-trang', 'nha', 'sach') and rng.random() < 0.4:
            orig = round_price(price * rng.uniform(1.3, 2.1))
        ai = rng.random() < 0.58
        if kind == 'sold':
            age = None  # đặt sau, theo đơn hàng
        elif kind == 'active':
            age = int(rng.betavariate(1.0, 2.4) * 75 * DAY)
        else:
            age = int(rng.uniform(10, 80) * DAY)
        out.append(dict(id=rid('l_'), seller=seller['id'], seller_name=seller['name'], title=title, desc=describe(cat, title, cond, ai), price=price, orig=orig,
                        cond=cond, loc=seller['loc'], cat=cat, icon=icon, tags=hashtags(cat, title), status=kind, age_min=age, ai=ai,
                        verdict='', score=0, n_images=wpick([(1, 55), (2, 35), (3, 10)])))
    # vài tin mới đăng trong vài giờ qua để trang chủ có cảm giác đang hoạt động
    act = [l for l in out if l['status'] == 'active']
    for l, m in zip(rng.sample(act, 9), [6, 22, 48, 95, 140, 200, 330, 560, 760]):
        l['age_min'] = m
    verdicts = [('Nghi hàng giả', 71), ('Hình ảnh không khớp sản phẩm', 64), ('Giá thấp bất thường', 58), ('Nội dung quảng cáo trùng lặp', 62)]
    for l in [x for x in out if x['status'] == 'removed']:
        l['verdict'], l['score'] = pick(verdicts)
        l['n_images'] = 1
    return out


# ------------------------------------------------------------------ đơn hàng, đánh giá
REV = {
    5: ['Hàng đúng mô tả, đóng gói cẩn thận, người bán nhiệt tình. Rất hài lòng!', 'Sản phẩm như mới, giao nhanh hơn dự kiến. Sẽ ủng hộ tiếp.',
        'Giá hợp lý, bạn bán tư vấn kỹ. 5 sao!', 'Dùng ổn, đúng như ảnh. Cảm ơn bạn nhiều.', 'Giao nhanh, hàng sạch đẹp, đúng mô tả.',
        'Mua lần hai rồi, người bán uy tín.', 'Hàng chất lượng hơn mong đợi, trả lời tin nhắn rất nhanh.', 'Đóng gói kỹ, mở ra không trầy xước chỗ nào.'],
    4: ['Hàng ổn so với giá, có vài vết xước nhỏ như mô tả.', 'Giao hơi chậm một chút nhưng hàng tốt.', 'Đúng mô tả, bạn bán trả lời tin nhắn nhanh.'],
    3: ['Hàng tạm ổn, đóng gói hơi sơ sài.', 'Sản phẩm đúng mô tả nhưng giao chậm hơn hẹn.'],
    2: ['Hàng trầy xước nhiều hơn ảnh, mong người bán mô tả kỹ hơn.'],
    1: ['Giao sai màu so với đơn, đã nhắn nhưng chưa được phản hồi.'],
}


def make_orders(users, listings):
    buyers = [u for u in users if u['role'] == 'buyer' and u['status'] == 'active']
    fav_buyers = rng.sample(buyers, 12)  # người mua thường xuyên
    orders, reviews = [], []
    sold = [l for l in listings if l['status'] == 'sold']
    ages = sorted(rng.uniform(0.15, 120) for _ in sold)
    rng.shuffle(sold)
    for l, a_days in zip(sold, ages):
        buyer = pick(fav_buyers) if rng.random() < 0.35 else pick(buyers)
        a = int(a_days * DAY)
        s, d = rng.uniform(0.3, 1.5) * DAY, rng.uniform(1.0, 3.5) * DAY
        ev = {'placed': a, 'paid': a}
        status = 'paid'
        if a >= s:
            ev['shipping'], status = int(a - s), 'shipping'
            if a >= s + d + 0.1 * DAY:
                ev['delivered'], status = int(a - s - d), 'delivered'
        l['age_min'] = a + int(rng.uniform(0.3, 8) * DAY)
        oid = rid('DH-', 8, True)
        orders.append(dict(id=oid, listing=l['id'], buyer=buyer['id'], seller=l['seller'], amount=l['price'], status=status, age_min=a, events=ev,
                           receiver=buyer['name'], phone=buyer['phone'], address=buyer['address'], ref='DEMO-' + rid('', 10, True), title=l['title']))
        if status == 'delivered' and rng.random() < 0.8:
            r_age = ev['delivered'] - int(rng.uniform(0.2, 3) * DAY)
            if r_age < 5:
                continue
            rating = wpick([(5, 62), (4, 24), (3, 8), (2, 4), (1, 2)])
            reviews.append(dict(order=oid, seller=l['seller'], buyer=buyer['id'], buyer_name=buyer['name'], rating=rating, comment=pick(REV[rating]),
                                age_min=r_age, hidden=False))
    # một đánh giá bị Admin ẩn (nội dung không phù hợp), để màn hình kiểm duyệt có dữ liệu
    if reviews:
        reviews[len(reviews) // 2].update(rating=1, comment='Người bán lừa đảo, đừng mua!!! (nội dung bị Admin ẩn vì không có căn cứ)', hidden=True)
    return orders, reviews


# ------------------------------------------------------------------ AI
def make_jobs(users, listings):
    jobs, audits = [], []
    for l in listings:
        if not l['ai']:
            continue
        jid = rid('job_', 12)
        opt = round_price(l['price'] * rng.uniform(0.9, 1.12))
        quick = round_price(opt * rng.uniform(0.82, 0.92))
        cat_name = l['title'].split(',')[0]
        res = dict(titles=[l['title'], l['title'].split(',')[0] + ', ' + pick(['còn rất đẹp', 'giá tốt', 'hoạt động ổn định'])],
                   descriptions=[l['desc']], hashtags=l['tags'], price_quick=quick, price_optimal=opt, confidence=rng.randint(58, 93),
                   basis=f'Dựa trên {rng.randint(4, 14)} tin tương tự trong 90 ngày qua', sources=[
                       dict(source='Bảng giá tham chiếu MASM', title=cat_name, price=round_price(opt * rng.uniform(0.95, 1.1)), condition=l['cond']),
                       dict(source='Tin tương tự trên MASM', title=cat_name, price=round_price(opt * rng.uniform(0.9, 1.08)), condition=l['cond']),
                       dict(source='Tin tương tự trên MASM', title=cat_name, price=round_price(opt * rng.uniform(0.88, 1.12)), condition='Tốt')],
                   product=dict(name=cat_name, category=l['cat'], brand='', model='', wear=l['cond'], confidence=rng.randint(70, 97)), post_time='19:30')
        a = (l['age_min'] or 0) + rng.randint(6, 40)
        jobs.append(dict(id=jid, seller=l['seller'], status='SUCCEEDED', age_min=a, result=res))
        audits.append(dict(actor=l['seller'], action='listing.ai_job', target=f"{l['id']}: {jid}", age_min=max(0, a - rng.randint(2, 6))))
    sellers = [u for u in users if u['role'] == 'seller']
    for _ in range(14):
        jobs.append(dict(id=rid('job_', 12), seller=pick(sellers)['id'], status='FAILED', age_min=int(rng.uniform(0.2, 60) * DAY), result=None,
                         error='Không tạo được gợi ý. Bạn có thể đăng tin thủ công.'))
    return jobs, audits


# ------------------------------------------------------------------ tin nhắn
BUYER_Q = ['Chào bạn, {x} còn không ạ?', 'Bạn ơi {x} còn bảo hành không?', 'Giảm giúp mình chút được không bạn?', 'Hàng có trầy xước chỗ nào không bạn?',
           'Bạn cho mình xin thêm ảnh thực tế được không?', 'Mình ở {loc}, ship về có nhanh không bạn?', 'Bạn có xuất hóa đơn hay giấy tờ gì kèm không?',
           'Hàng dùng được bao lâu rồi bạn?', 'Mình chốt luôn nếu giá 50k bớt được không?']
SELLER_A = ['Chào bạn, bên mình còn nhé.', 'Còn bạn nhé, mình để dùng thôi nên còn rất mới.', 'Mình bớt cho bạn 50k nếu chốt hôm nay nhé.', 'Hàng không trầy xước gì đâu bạn, mình chụp thêm ảnh gửi bạn nhé.',
            'Mình ship toàn quốc, thường 2 đến 3 ngày là tới bạn nhé.', 'Hàng còn đầy đủ phụ kiện như hình ạ.', 'Mình dùng được khoảng 1 năm thôi bạn.', 'Giá này mình đã để mềm rồi bạn ơi, bớt thêm 30k thôi nhé.']
BUYER_END = ['Ok mình đặt luôn nhé, cảm ơn bạn!', 'Vậy mình chốt nha, bạn giữ hàng giúp mình.', 'Cảm ơn bạn, để mình suy nghĩ thêm rồi nhắn lại nhé.', 'Okie bạn, mình đặt ngay đây.']
SELLER_END = ['Cảm ơn bạn, mình đóng gói gửi ngay nhé.', 'Ok bạn, mình đã giữ hàng cho bạn.', 'Bạn đặt đơn trên MASM giúp mình, mình gửi hàng liền nhé.']


def make_conversations(users, listings, orders):
    buyers = [u for u in users if u['role'] == 'buyer' and u['status'] == 'active']
    by_id = {u['id']: u for u in users}
    lmap = {l['id']: l for l in listings}
    convs, seen = [], set()

    def build(l, buyer, end_age, closing):
        k = rng.randint(2, 8)
        t = end_age + int(rng.uniform(5, 6 * 60)) * k
        msgs = []
        who = 'buyer'
        for i in range(k):
            if who == 'buyer':
                body = pick(BUYER_Q).format(x='sản phẩm này', loc=buyer['loc'])
                if i == 0:
                    body = f"Chào bạn, {l['title'].split(',')[0]} còn không ạ?"
            else:
                body = pick(SELLER_A)
            if i == k - 1 and closing:
                who, body = ('buyer', pick(BUYER_END)) if i % 2 == 0 else ('seller', pick(SELLER_END))
            msgs.append(dict(frm=who, body=body, age_min=max(0, t)))
            t -= int(rng.uniform(2, 180))
            who = 'seller' if who == 'buyer' else 'buyer'
        msgs.sort(key=lambda m: -m['age_min'])
        la = l['age_min']
        if la is not None and msgs[0]['age_min'] > la - 5:
            shift = msgs[0]['age_min'] - (la - 5)
            for m in msgs:
                m['age_min'] = max(0, m['age_min'] - shift)
        # xen kẽ người gửi cho đúng thứ tự thời gian
        for i, m in enumerate(msgs):
            m['frm'] = 'buyer' if i % 2 == 0 else 'seller'
        return dict(listing=l['id'], buyer=buyer['id'], messages=msgs)

    for o in orders:
        if rng.random() < 0.75:
            l = lmap[o['listing']]
            convs.append(build(l, by_id[o['buyer']], o['age_min'] + 30, True))
            seen.add((l['id'], o['buyer']))
    act = [l for l in listings if l['status'] == 'active']
    for l in rng.sample(act, min(len(act), 85)):
        b = pick(buyers)
        if (l['id'], b['id']) in seen:
            continue
        seen.add((l['id'], b['id']))
        end = min(int(rng.betavariate(1, 3) * 20 * DAY), max(10, l['age_min'] - 20))
        convs.append(build(l, b, end, rng.random() < 0.3))
    # cuộc trò chuyện mới trong vài giờ qua
    for l in rng.sample(act, 6):
        b = pick(buyers)
        if (l['id'], b['id']) in seen:
            continue
        seen.add((l['id'], b['id']))
        convs.append(build(l, b, rng.randint(3, 120), False))
    return convs


# ------------------------------------------------------------------ báo cáo, yêu thích, thông báo, nhật ký
REASONS = ['Nghi ngờ hàng giả', 'Hình ảnh không khớp sản phẩm', 'Giá thấp bất thường, có dấu hiệu lừa đảo', 'Nội dung quảng cáo, đăng trùng nhiều lần', 'Mô tả không đúng sự thật']


def make_reports(users, listings):
    buyers = [u for u in users if u['role'] == 'buyer' and u['status'] == 'active']
    reports, audits = [], []
    for l in [x for x in listings if x['status'] == 'removed']:
        age = l['age_min'] - int(rng.uniform(0.5, 6) * DAY)
        age = max(DAY, age)
        rid_ = rid('BC-', 8, True)
        reports.append(dict(id=rid_, listing=l['id'], title=l['title'], reason=pick(REASONS), reporter=pick(buyers)['id'], count=rng.choice([1, 1, 2, 3]), status='done',
                            action='remove', note='Đã gỡ tin do vi phạm quy tắc cộng đồng.', age_min=age))
        audits.append(dict(actor='admin', action='listing.removed', target=l['id'], age_min=max(0, age - int(rng.uniform(0.1, 1) * DAY))))
        audits.append(dict(actor='admin', action='report.remove', target=rid_, age_min=max(0, age - int(rng.uniform(0.1, 1) * DAY))))
    act = [x for x in listings if x['status'] == 'active' and x['age_min'] > 3 * DAY]
    pool = rng.sample(act, 9)
    for i, l in enumerate(pool):
        st, ac, note = [('done', 'ignore', 'Đã kiểm tra, tin hợp lệ.'), ('done', 'warn', 'Đã nhắc người bán bổ sung ảnh thật.'), ('progress', '', ''),
                        ('new', '', ''), ('new', '', ''), ('done', 'ignore', 'Đã kiểm tra, tin hợp lệ.'), ('new', '', ''), ('progress', '', ''), ('new', '', '')][i]
        age = int(rng.uniform(0.1, 1.5) * DAY) if st == 'new' else int(rng.uniform(2, 40) * DAY)
        rid_ = rid('BC-', 8, True)
        reports.append(dict(id=rid_, listing=l['id'], title=l['title'], reason=pick(REASONS), reporter=pick(buyers)['id'], count=1, status=st, action=ac, note=note, age_min=age))
        if st == 'done':
            audits.append(dict(actor='admin', action='report.' + ac, target=rid_, age_min=max(0, age - int(rng.uniform(0.1, 1) * DAY))))
    # một tin từng bị gỡ rồi được Admin khôi phục
    l = pick([x for x in act if x not in pool])
    audits.append(dict(actor='admin', action='listing.removed', target=l['id'], age_min=int(l['age_min'] * 0.5)))
    audits.append(dict(actor='admin', action='listing.restored', target=l['id'], age_min=int(l['age_min'] * 0.5) - int(0.4 * DAY)))
    return reports, audits


def make_favorites(users, listings):
    buyers = [u for u in users if u['role'] == 'buyer']
    live = [l for l in listings if l['status'] in ('active', 'sold')]
    favs = []
    for b in buyers:
        for l in rng.sample(live, rng.randint(3, 14)):
            favs.append(dict(user=b['id'], listing=l['id']))
    return favs


def make_notifications(users, listings, orders, reviews, jobs, convs):
    notes = []
    lmap = {l['id']: l for l in listings}
    omap = {o['id']: o for o in orders}
    bmap = {u['id']: u for u in users}
    for o in orders:
        ev = o['events']
        notes.append(dict(user=o['seller'], kind='order_paid', title='Có đơn mới đã thanh toán', body=o['title'], link='/orders/' + o['id'], age_min=ev['paid']))
        notes.append(dict(user=o['buyer'], kind='order_paid', title='Thanh toán thành công', body=o['title'], link='/orders/' + o['id'], age_min=ev['paid']))
        if 'shipping' in ev:
            notes.append(dict(user=o['buyer'], kind='order_shipped', title='Đơn hàng đang được giao', body=o['title'], link='/orders/' + o['id'], age_min=ev['shipping']))
        if 'delivered' in ev:
            notes.append(dict(user=o['seller'], kind='order_delivered', title='Người mua đã nhận hàng', body=o['title'], link='/orders/' + o['id'], age_min=ev['delivered']))
    for r in reviews:
        o = omap[r['order']]
        notes.append(dict(user=r['seller'], kind='review_received', title='Bạn nhận được một đánh giá mới', body=o['title'], link='/profile/' + r['seller'], age_min=r['age_min']))
    for j in jobs:
        if j['status'] == 'SUCCEEDED':
            notes.append(dict(user=j['seller'], kind='ai_done', title='AI đã soạn xong gợi ý', body='Bạn xem lại và chỉnh sửa trước khi đăng.', link='/sell', age_min=max(0, j['age_min'] - 1)))
    for c in convs:
        l = lmap[c['listing']]
        last = c['messages'][-1]
        if last['frm'] == 'buyer':
            notes.append(dict(user=l['seller'], kind='message', title='Tin nhắn mới từ ' + bmap[c['buyer']]['name'], body=l['title'], link='/messages', age_min=last['age_min']))
        else:
            notes.append(dict(user=c['buyer'], kind='message', title='Tin nhắn mới từ ' + l['seller_name'], body=l['title'], link='/messages', age_min=last['age_min']))
    for l in listings:
        if l['status'] == 'removed':
            notes.append(dict(user=l['seller'], kind='listing_removed', title='Tin của bạn đã bị gỡ', body=l['title'] + '. Lý do: ' + l['verdict'], link='/my/listings',
                              age_min=max(0, l['age_min'] - int(rng.uniform(1, 5) * DAY))))
    # đã đọc với thông báo cũ; chỉ giữ chưa đọc cho vài thông báo mới nhất của mỗi người
    by_user = {}
    for n in notes:
        by_user.setdefault(n['user'], []).append(n)
    for lst in by_user.values():
        lst.sort(key=lambda n: n['age_min'])
        for i, n in enumerate(lst):
            n['read'] = not (i < 3 and n['age_min'] < 4 * DAY)
    return notes


def make_edits(listings):
    audits = []
    for l in listings:
        if l['status'] in ('active', 'sold') and rng.random() < 0.2:
            audits.append(dict(actor=l['seller'], action='listing.edited', target=l['id'], age_min=max(1, int(l['age_min'] * rng.uniform(0.2, 0.8)))))
    return audits


# ------------------------------------------------------------------ ảnh
def load_icon(name):
    p = os.path.join(ICON_DIR, name + '.mjs')
    if not os.path.exists(p):
        return None
    t = open(p, encoding='utf-8').read()
    m = re.search(r'node:\s*(\[.*?\n  \])\n\};', t, flags=re.S)
    if not m:
        return None
    js = re.sub(r'(?<=[{,\s])([A-Za-z][A-Za-z0-9-]*)\s*:', r'"\1":', m.group(1))
    try:
        node = json.loads(js)
    except Exception:
        return None
    out = []
    for tag, attrs in node:
        a = ' '.join(f'{k}="{v}"' for k, v in attrs.items() if k != 'key')
        out.append(f'<{tag} {a}/>')
    return ''.join(out)


CAT_HUE = {'dien-tu': 212, 'xe': 22, 'nha': 152, 'thoi-trang': 332, 'sach': 42, 'khac': 268}


def hsl(h, s, l, a=1):
    return f'hsla({h % 360:.0f},{s}%,{l}%,{a})'


def make_svg(icon_svg, hue, variant, seed):
    r = random.Random(seed)
    w, h = 640, 480
    sc = [9.0, 7.2, 13.5][variant % 3]
    rot = [r.uniform(-5, 5), r.uniform(-9, 9), r.uniform(-14, 14)][variant % 3]
    cx, cy = [(320, 236), (300 + r.uniform(-30, 30), 240), (350, 262)][variant % 3]
    bokeh = ''.join(f'<circle cx="{r.uniform(40, 600):.0f}" cy="{r.uniform(30, 250):.0f}" r="{r.uniform(24, 90):.0f}" fill="{hsl(hue + r.uniform(-18, 18), 60, 88)}" opacity="{r.uniform(.35, .6):.2f}"/>' for _ in range(5))
    pattern = ''
    if variant == 1:
        pattern = ''.join(f'<line x1="{x}" y1="0" x2="{x}" y2="{h}" stroke="{hsl(hue, 30, 82)}" stroke-width="1" opacity=".5"/>' for x in range(0, w, 40))
    gx = cx - 12 * sc
    gy = cy - 12 * sc
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{hsl(hue, 42, 95)}"/><stop offset="1" stop-color="{hsl(hue, 38, 88)}"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{hsl(hue, 26, 82)}"/><stop offset="1" stop-color="{hsl(hue, 22, 72)}"/></linearGradient>
<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="{hsl(hue, 50, 25)}" flood-opacity=".28"/></filter>
</defs>
<rect width="{w}" height="{h}" fill="url(#wall)"/>{pattern}{bokeh}
<rect y="{h * 0.7:.0f}" width="{w}" height="{h * 0.3:.0f}" fill="url(#floor)"/>
<ellipse cx="{cx:.0f}" cy="{h * 0.78:.0f}" rx="{min(220, 120 * (sc / 6.4)):.0f}" ry="16" fill="rgba(20,20,40,.22)" filter="url(#b)"/>
<g transform="translate({gx:.1f} {gy:.1f}) rotate({rot:.1f} {12 * sc:.1f} {12 * sc:.1f}) scale({sc})" fill="{hsl(hue, 80, 93)}" stroke="{hsl(hue, 58, 30)}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">{icon_svg}</g>
</svg>'''


def render_images(listings, no_images):
    todo = []
    for l in listings:
        keys = []
        for i in range(l['n_images']):
            k = f"seed/{l['id']}-{i + 1}.jpg"
            keys.append(k)
            todo.append((l, i, k))
        l['image_keys'] = keys
    if no_images:
        return
    from playwright.sync_api import sync_playwright
    from PIL import Image
    import io
    os.makedirs(OUT_IMG, exist_ok=True)
    cache = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 640, 'height': 480})
        for l, i, key in todo:
            if l['icon'] not in cache:
                ic = load_icon(l['icon']) or load_icon('package')
                cache[l['icon']] = ic
            hue = CAT_HUE[l['cat']] + random.Random(l['id']).uniform(-24, 24)
            svg = make_svg(cache[l['icon']], hue, i, zlib.crc32(f"{l['id']}-{i}".encode()))
            pg.set_content(f'<html><body style="margin:0">{svg}</body></html>')
            im = Image.open(io.BytesIO(pg.screenshot(clip={'x': 0, 'y': 0, 'width': 640, 'height': 480}))).convert('RGB')
            base = os.path.join(OUT_IMG, os.path.basename(key)[:-4])
            im.save(base + '.jpg', 'JPEG', quality=76, optimize=True)
            im.resize((320, 240), Image.LANCZOS).save(base + '.thumb.jpg', 'JPEG', quality=74, optimize=True)
        b.close()


def fix_user_ages(users, listings, orders, reviews, convs):
    oldest = {}

    def see(uid, age):
        oldest[uid] = max(oldest.get(uid, 0), age)

    for l in listings:
        see(l['seller'], l['age_min'])
    for o in orders:
        see(o['buyer'], o['age_min'])
    for r in reviews:
        see(r['buyer'], r['age_min'])
    for c in convs:
        see(c['buyer'], max(m['age_min'] for m in c['messages']))
    for u in users:
        u['age_days'] = max(u['age_days'], oldest.get(u['id'], 0) // DAY + 6)


# ------------------------------------------------------------------ chính
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--no-images', action='store_true')
    args = ap.parse_args()
    users = make_users()
    listings = make_listings(users)
    orders, reviews = make_orders(users, listings)
    for l in listings:
        if l['status'] == 'removed':
            l['age_min'] = max(l['age_min'], 4 * DAY)
    jobs, audits = make_jobs(users, listings)
    reports, raud = make_reports(users, listings)
    audits += raud + make_edits(listings)
    convs = make_conversations(users, listings, orders)
    favs = make_favorites(users, listings)
    notes = make_notifications(users, listings, orders, reviews, jobs, convs)
    fix_user_ages(users, listings, orders, reviews, convs)
    render_images(listings, args.no_images)
    data = dict(version=1, users=users, listings=listings, jobs=jobs, orders=orders, reviews=reviews, conversations=convs, favorites=favs,
                reports=reports, notifications=notes, audits=audits)
    for u in data['users']:
        u.pop('cats', None)
        u.pop('loc', None)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    st = {}
    for l in listings:
        st[l['status']] = st.get(l['status'], 0) + 1
    print('users', len(users), 'listings', len(listings), st, 'orders', len(orders), 'reviews', len(reviews), 'jobs', len(jobs), 'convs', len(convs),
          'msgs', sum(len(c['messages']) for c in convs), 'favs', len(favs), 'reports', len(reports), 'notes', len(notes), 'audits', len(audits))


if __name__ == '__main__':
    main()
