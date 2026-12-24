from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.deps import Permission
from app.core.security import hash_password
from app.models.customer import Customer
from app.models.product import Product
from app.models.sale import Sale, SaleItem
from app.models.user import User, UserPermission
from app.services.pricing_service import get_or_create_active_rule


def seed_initial_data(db: Session, settings: Settings) -> None:
    """Idempotently seed default admin user, pricing rule, and optional demo records."""
    get_or_create_active_rule(db)

    if db.query(User).count() == 0:
        admin = User(
            username=settings.default_admin_username,
            full_name=settings.default_admin_full_name,
            password_hash=hash_password(settings.default_admin_password),
            is_active=True,
            permissions=[UserPermission(permission=Permission.ADMIN.value)],
        )
        db.add(admin)
        db.commit()

    if not settings.seed_demo_data:
        return

    if db.query(Product).count() == 0:
        demo_products = [
            Product(
                name="Logitech G102 Lightsync",
                persian_name="ماوس گیمینگ لاجیتک G102",
                brand="Logitech",
                model="G102",
                category="ماوس و تجهیزات گیمینگ",
                sku="LG-G102-BLK",
                specifications="RGB Lightsync, 8000 DPI, USB",
                purchase_price=920_000,
                selling_price=1_150_000,
                stock=14,
                low_stock_threshold=4,
            ),
            Product(
                name="Redragon K552 Kumara",
                persian_name="کیبورد مکانیکال ردراگون K552",
                brand="Redragon",
                model="K552",
                category="کیبورد مکانیکال",
                sku="RD-K552-RGB",
                specifications="Mechanical RGB, TKL 87 Keys",
                purchase_price=1_850_000,
                selling_price=2_290_000,
                stock=7,
                low_stock_threshold=3,
            ),
            Product(
                name="Samsung 990 EVO 1TB",
                persian_name="اس‌اس‌دی سامسونگ 990 EVO یک ترابایت",
                brand="Samsung",
                model="990 EVO",
                category="حافظه و ذخیره‌سازی",
                sku="SM-990EVO-1T",
                specifications="1TB NVMe M.2 PCIe 4.0/5.0",
                purchase_price=4_650_000,
                selling_price=5_490_000,
                stock=3,
                low_stock_threshold=4,
            ),
            Product(
                name="TP-Link Archer C6",
                persian_name="روتر بی‌سیم تی‌پی-لینک Archer C6",
                brand="TP-Link",
                model="Archer C6",
                category="تجهیزات شبکه",
                sku="TP-ARC6-V4",
                specifications="AC1200 Dual Band Gigabit V4",
                purchase_price=1_380_000,
                selling_price=1_720_000,
                stock=11,
                low_stock_threshold=3,
            ),
            Product(
                name="Kingston Fury Beast 16GB DDR4",
                persian_name="رم دسکتاپ کینگستون Fury Beast 16GB",
                brand="Kingston",
                model="Fury Beast",
                category="حافظه و ذخیره‌سازی",
                sku="KG-FB16-3200",
                specifications="16GB DDR4 3200MHz",
                purchase_price=1_720_000,
                selling_price=2_090_000,
                stock=19,
                low_stock_threshold=5,
            ),
        ]
        db.add_all(demo_products)
        db.commit()

    if db.query(Customer).count() == 0:
        demo_customers = [
            Customer(full_name="علی رضایی", phone="09123456781", note="خریدار تجهیزات گیمینگ"),
            Customer(full_name="سارا محمدی", phone="09128765432", note="مدیر خرید دفتر طراحی"),
            Customer(full_name="امیرحسین کریمی", phone="09351122334", note="علاقه‌مند به لوازم جانبی"),
        ]
        db.add_all(demo_customers)
        db.commit()

        # Seed one initial sample invoice linked to real rows
        first_customer = demo_customers[0]
        g102 = db.query(Product).filter(Product.sku == "LG-G102-BLK").first()
        evo = db.query(Product).filter(Product.sku == "SM-990EVO-1T").first()
        admin = db.query(User).first()
        if g102 and evo and db.query(Sale).count() == 0:
            item1 = SaleItem(
                product_id=evo.id,
                product_name_snapshot=f"{evo.persian_name} ({evo.name})",
                quantity=1,
                purchase_price_at_sale=evo.purchase_price,
                selling_price_at_sale=evo.selling_price,
                line_total=evo.selling_price,
                line_profit=evo.selling_price - evo.purchase_price,
            )
            item2 = SaleItem(
                product_id=g102.id,
                product_name_snapshot=f"{g102.persian_name} ({g102.name})",
                quantity=1,
                purchase_price_at_sale=g102.purchase_price,
                selling_price_at_sale=g102.selling_price,
                line_total=g102.selling_price,
                line_profit=g102.selling_price - g102.purchase_price,
            )
            sale = Sale(
                invoice_number="BG-2026-1001",
                customer_id=first_customer.id,
                created_by_user_id=admin.id if admin else None,
                total_amount=item1.line_total + item2.line_total,
                total_profit=item1.line_profit + item2.line_profit,
                note="فاکتور نمونه اولیه",
                items=[item1, item2],
            )
            db.add(sale)
            db.commit()
