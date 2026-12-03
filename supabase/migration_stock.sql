-- Migrasi fitur Stok Produk & Validasi Order Atomik
-- Jalankan file ini di Supabase Dashboard -> SQL Editor -> New Query -> Run

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS stock INTEGER NOT NULL DEFAULT 20 CHECK (stock >= 0);

CREATE OR REPLACE FUNCTION public.create_order(
    p_user_id BIGINT,
    p_guest_name VARCHAR,
    p_guest_phone VARCHAR,
    p_method VARCHAR,
    p_address VARCHAR,
    p_pickup VARCHAR,
    p_pay VARCHAR,
    p_note VARCHAR,
    p_total BIGINT,
    p_delivery_fee INTEGER,
    p_status VARCHAR,
    p_items JSONB,
    p_save_address BOOLEAN DEFAULT FALSE
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order_id BIGINT;
    v_item JSONB;
    v_pid VARCHAR(40);
    v_qty INTEGER;
    v_prod_name VARCHAR(100);
    v_prod_stock INTEGER;
BEGIN
    FOR v_item IN
        SELECT elem
        FROM jsonb_array_elements(p_items) AS elem
        ORDER BY elem->>'product_id'
    LOOP
        v_pid := v_item->>'product_id';
        v_qty := (v_item->>'qty')::INTEGER;

        SELECT name, stock INTO v_prod_name, v_prod_stock
        FROM public.products
        WHERE id = v_pid
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'OUT_OF_STOCK:Produk "%" sudah tidak tersedia.', COALESCE(v_item->>'name', v_pid);
        END IF;

        IF v_prod_stock <= 0 THEN
            RAISE EXCEPTION 'OUT_OF_STOCK:Stok % sedang habis.', v_prod_name;
        END IF;

        IF v_prod_stock < v_qty THEN
            RAISE EXCEPTION 'OUT_OF_STOCK:Stok % tinggal % (kamu memesan %).', v_prod_name, v_prod_stock, v_qty;
        END IF;

        UPDATE public.products
        SET stock = stock - v_qty
        WHERE id = v_pid;
    END LOOP;

    INSERT INTO public.orders (
        user_id, guest_name, guest_phone, method, address,
        pickup, pay, note, total, delivery_fee, status
    )
    VALUES (
        p_user_id, p_guest_name, p_guest_phone, p_method, p_address,
        p_pickup, p_pay, p_note, p_total, p_delivery_fee, p_status
    )
    RETURNING id INTO v_order_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        INSERT INTO public.order_items (order_id, product_id, name, price, qty)
        VALUES (
            v_order_id,
            v_item->>'product_id',
            v_item->>'name',
            (v_item->>'price')::INTEGER,
            (v_item->>'qty')::INTEGER
        );
    END LOOP;

    IF p_user_id IS NOT NULL AND p_method = 'antar' AND p_save_address THEN
        UPDATE public.customers
        SET address = p_address
        WHERE id = p_user_id;
    END IF;

    RETURN v_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_status(
    p_order_id BIGINT,
    p_new_status VARCHAR
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_old_status VARCHAR(80);
    v_row RECORD;
    v_prod_name VARCHAR(100);
    v_prod_stock INTEGER;
BEGIN
    SELECT status INTO v_old_status
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ORDER_NOT_FOUND:Pesanan tidak ditemukan.';
    END IF;

    IF v_old_status = p_new_status THEN
        RETURN;
    END IF;

    IF v_old_status <> 'Dibatalkan' AND p_new_status = 'Dibatalkan' THEN
        FOR v_row IN
            SELECT product_id, qty
            FROM public.order_items
            WHERE order_id = p_order_id
            ORDER BY product_id
        LOOP
            UPDATE public.products
            SET stock = stock + v_row.qty
            WHERE id = v_row.product_id;
        END LOOP;
    ELSIF v_old_status = 'Dibatalkan' AND p_new_status <> 'Dibatalkan' THEN
        FOR v_row IN
            SELECT product_id, name, qty
            FROM public.order_items
            WHERE order_id = p_order_id
            ORDER BY product_id
        LOOP
            SELECT name, stock INTO v_prod_name, v_prod_stock
            FROM public.products
            WHERE id = v_row.product_id
            FOR UPDATE;

            IF FOUND THEN
                IF v_prod_stock < v_row.qty THEN
                    RAISE EXCEPTION 'OUT_OF_STOCK:Stok % tinggal %, tidak cukup untuk mengaktifkan pesanan ini (%).', v_prod_name, v_prod_stock, v_row.qty;
                END IF;
                UPDATE public.products
                SET stock = stock - v_row.qty
                WHERE id = v_row.product_id;
            END IF;
        END LOOP;
    END IF;

    UPDATE public.orders
    SET status = p_new_status
    WHERE id = p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(BIGINT, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BIGINT, INTEGER, VARCHAR, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order(BIGINT, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BIGINT, INTEGER, VARCHAR, JSONB, BOOLEAN) TO service_role;

REVOKE ALL ON FUNCTION public.update_order_status(BIGINT, VARCHAR) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_order_status(BIGINT, VARCHAR) TO service_role;

NOTIFY pgrst, 'reload schema';
