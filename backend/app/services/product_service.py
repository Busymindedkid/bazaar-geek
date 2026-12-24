from app.models.product import Product
from app.schemas.product import ProductOut


def compute_stock_status(stock: int, low_stock_threshold: int) -> str:
    if stock <= 0:
        return "out_of_stock"
    if stock <= low_stock_threshold:
        return "low_stock"
    return "in_stock"


def serialize_product(product: Product) -> ProductOut:
    return ProductOut(
        id=product.id,
        name=product.name,
        persian_name=product.persian_name,
        brand=product.brand,
        model=product.model,
        category=product.category,
        sku=product.sku,
        specifications=product.specifications,
        purchase_price=product.purchase_price,
        selling_price=product.selling_price,
        stock=product.stock,
        low_stock_threshold=product.low_stock_threshold,
        unit_profit=product.selling_price - product.purchase_price,
        stock_status=compute_stock_status(product.stock, product.low_stock_threshold),
        created_at=product.created_at,
        updated_at=product.updated_at,
    )
