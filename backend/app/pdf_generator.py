import hashlib
import zlib
from datetime import UTC, datetime

from app.models import User, Warranty
from app.security import parse_jpeg_dimensions

# US Letter dimensions in PDF points (72 pt/in)
_PAGE_W = 612
_PAGE_H = 792
_MARGIN_L = 50
_CONTENT_W = _PAGE_W - (_MARGIN_L * 2)

# Brand palette matching the Clearline web UI (0..1 RGB)
_BRAND_RGB = "0.059 0.298 0.361"  # #0F4C5C
_INK_DARK = "0.059 0.090 0.165"   # #0F172A
_INK_MID = "0.278 0.333 0.412"    # #475569
_INK_MUTED = "0.392 0.455 0.545"  # #64748B
_CANVAS_BG = "0.973 0.980 0.988"  # #F8FAFC
_HAIRLINE = "0.886 0.910 0.941"   # #E2E8F0
_WHITE = "1 1 1"


def _pdf_escape(text: str) -> str:
    """Sanitize to printable WinAnsi-safe ASCII and escape PDF literal string metacharacters."""
    replacements = {
        "\u2014": "-",
        "\u2013": "-",
        "\u00b7": "|",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2026": "...",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    ascii_text = text.encode("ascii", errors="replace").decode("ascii")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _wrap_text(text: str, max_chars: int = 86, max_lines: int = 5) -> list[str]:
    words = text.split()
    if not words:
        return ["No additional inspection notes recorded."]
    lines: list[str] = []
    cur = words[0]
    for word in words[1:]:
        if len(cur) + 1 + len(word) <= max_chars:
            cur = f"{cur} {word}"
        else:
            lines.append(cur)
            cur = word
            if len(lines) == max_lines - 1:
                break
    lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
    return lines


def _draw_text(
    ops: list[str],
    x: float,
    y: float,
    text: str,
    *,
    font: str = "F1",
    size: float = 9.5,
    rgb: str = _INK_DARK,
) -> None:
    ops.append(f"BT /{font} {size:.1f} Tf {rgb} rg 1 0 0 1 {x:.1f} {y:.1f} Tm ({_pdf_escape(text)}) Tj ET")


def _draw_rect(
    ops: list[str],
    x: float,
    y: float,
    w: float,
    h: float,
    *,
    fill_rgb: str | None = None,
    stroke_rgb: str | None = None,
    line_width: float = 0.6,
) -> None:
    ops.append(f"{line_width:.2f} w")
    if fill_rgb:
        ops.append(f"{fill_rgb} rg")
    if stroke_rgb:
        ops.append(f"{stroke_rgb} RG")
    op = "B" if (fill_rgb and stroke_rgb) else ("f" if fill_rgb else "S")
    ops.append(f"{x:.1f} {y:.1f} {w:.1f} {h:.1f} re {op}")


def _draw_kv_table(
    ops: list[str],
    top_y: float,
    section_title: str,
    rows: list[tuple[str, str]],
) -> float:
    _draw_text(ops, _MARGIN_L, top_y, section_title, font="F2", size=10.5, rgb=_INK_DARK)
    y = top_y - 10
    row_h = 20
    label_w = 175
    val_w = _CONTENT_W - label_w

    # Header bar
    _draw_rect(ops, _MARGIN_L, y - row_h, _CONTENT_W, row_h, fill_rgb=_CANVAS_BG, stroke_rgb=_HAIRLINE)
    _draw_text(ops, _MARGIN_L + 8, y - 13.5, "Field", font="F2", size=8.5, rgb=_INK_DARK)
    _draw_text(ops, _MARGIN_L + label_w + 8, y - 13.5, "Value", font="F2", size=8.5, rgb=_INK_DARK)
    y -= row_h

    for label, value in rows:
        _draw_rect(ops, _MARGIN_L, y - row_h, label_w, row_h, fill_rgb=_WHITE, stroke_rgb=_HAIRLINE)
        _draw_rect(ops, _MARGIN_L + label_w, y - row_h, val_w, row_h, fill_rgb=_WHITE, stroke_rgb=_HAIRLINE)
        _draw_text(ops, _MARGIN_L + 8, y - 13.5, label[:30], font="F1", size=9.0, rgb=_INK_MID)
        _draw_text(ops, _MARGIN_L + label_w + 8, y - 13.5, value[:62], font="F3", size=8.5, rgb=_INK_DARK)
        y -= row_h

    return y - 18


def _assemble_pdf(objects: list[bytes]) -> bytes:
    """Serialize numbered PDF 1.4 objects with exact byte-offset xref table."""
    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for idx, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode("ascii"))
        out.extend(body)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    count = len(objects) + 1
    out.extend(f"xref\n0 {count}\n".encode("ascii"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    out.extend(
        (
            f"trailer\n<< /Size {count} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(out)


def build_claim_pdf_bytes(
    warranty: Warranty,
    user: User,
    receipt_bytes: bytes | None = None,
) -> bytes:
    """
    Generate a spec-compliant PDF 1.4 Warranty Claim Packet using Python stdlib only.
    Embeds JPEG receipts natively via /DCTDecode XObject; records SHA-256 verification
    metadata for PNG/PDF receipts (originals remain downloadable directly and in ZIP export).
    """
    generated_at = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    packet_ref = f"CLM-{str(warranty.id).split('-')[0].upper()}"
    price_str = f"{warranty.currency} {warranty.purchase_price_cents / 100:,.2f}"

    ops: list[str] = []

    # Top header banner
    _draw_rect(ops, _MARGIN_L, _PAGE_H - 64, _CONTENT_W, 24, fill_rgb=_BRAND_RGB)
    _draw_text(
        ops, _MARGIN_L + 10, _PAGE_H - 55.5,
        "CLEARLINE  |  WARRANTY CLAIM PACKET",
        font="F2", size=9.0, rgb=_WHITE,
    )
    _draw_text(
        ops, _MARGIN_L + _CONTENT_W - 115, _PAGE_H - 55.5,
        f"REF: {packet_ref}",
        font="F3", size=8.5, rgb=_WHITE,
    )

    # Title & holder line
    _draw_text(ops, _MARGIN_L, _PAGE_H - 96, warranty.item_name[:58], font="F2", size=17.0, rgb=_INK_DARK)
    _draw_text(
        ops, _MARGIN_L, _PAGE_H - 114,
        f"Compiled: {generated_at}   |   Holder: {user.full_name} ({user.email})",
        font="F1", size=8.5, rgb=_INK_MID,
    )
    _draw_rect(ops, _MARGIN_L, _PAGE_H - 124, _CONTENT_W, 1.5, fill_rgb=_BRAND_RGB)

    y: float = _PAGE_H - 148

    # Asset & Serial table
    y = _draw_kv_table(
        ops,
        y,
        "Asset & Serial Identification",
        [
            ("Item Name", warranty.item_name),
            ("Brand / Manufacturer", warranty.brand or "Unspecified"),
            ("Model Number", warranty.model_number or "-"),
            ("Serial Number", warranty.serial_number),
            ("Merchant", warranty.merchant or "Direct Retail"),
        ],
    )

    # Coverage table
    y = _draw_kv_table(
        ops,
        y,
        "Purchase & Coverage Window",
        [
            ("Purchase Price", price_str),
            ("Purchase Date", warranty.purchase_date.isoformat()),
            (
                "Return Window Cutoff",
                warranty.return_window_end.isoformat() if warranty.return_window_end else "-",
            ),
            ("Warranty Expiry Date", warranty.warranty_expiry_date.isoformat()),
        ],
    )

    # Receipt Attachment Verification block
    receipt_rows: list[tuple[str, str]]
    jpeg_embed: tuple[bytes, int, int] | None = None
    if warranty.receipt_storage_key:
        mime = warranty.receipt_mime_type or "application/octet-stream"
        if receipt_bytes is not None:
            sha256_hex = hashlib.sha256(receipt_bytes).hexdigest()
            size_label = f"{len(receipt_bytes):,} bytes"
            checksum_label = f"{sha256_hex[:32]}..."
            if mime == "image/jpeg" and receipt_bytes.startswith(b"\xff\xd8\xff"):
                dims = parse_jpeg_dimensions(receipt_bytes)
                if dims is not None:
                    jpeg_embed = (receipt_bytes, dims[0], dims[1])
        else:
            size_label = "Stored (download separately)"
            checksum_label = "Verify via archive export"
        receipt_rows = [
            ("Filename / Storage Key", warranty.receipt_storage_key),
            ("MIME Type", mime),
            ("Byte Size", size_label),
            ("SHA-256 Checksum", checksum_label),
        ]
    else:
        receipt_rows = [("Proof of Purchase", "No receipt file attached")]

    y = _draw_kv_table(ops, y, "Receipt Attachment Verification", receipt_rows)

    # Claim Notes box
    note_lines = _wrap_text(warranty.notes or "No additional inspection notes recorded.")
    _draw_text(ops, _MARGIN_L, y, "Claim Notes", font="F2", size=10.5, rgb=_INK_DARK)
    box_h = 16 + (len(note_lines) * 13)
    box_y = y - 10 - box_h
    _draw_rect(ops, _MARGIN_L, box_y, _CONTENT_W, box_h, fill_rgb=_CANVAS_BG, stroke_rgb=_HAIRLINE)
    line_y = y - 24
    for line in note_lines:
        _draw_text(ops, _MARGIN_L + 10, line_y, line, font="F1", size=9.0, rgb=_INK_MID)
        line_y -= 13

    # Optional native JPEG XObject embedding (/DCTDecode, zero external deps)
    img_obj_num: int | None = None
    if jpeg_embed is not None:
        raw_jpeg, img_w, img_h = jpeg_embed
        avail_h = max(0.0, box_y - 78)
        if avail_h >= 60:
            scale = min(220.0 / img_w, avail_h / img_h, 1.0)
            draw_w = img_w * scale
            draw_h = img_h * scale
            img_y = box_y - 26 - draw_h
            _draw_text(ops, _MARGIN_L, box_y - 16, "Embedded JPEG Receipt Preview", font="F2", size=9.0, rgb=_INK_DARK)
            _draw_rect(ops, _MARGIN_L, img_y, draw_w, draw_h, stroke_rgb=_HAIRLINE)
            ops.append(f"q {draw_w:.1f} 0 0 {draw_h:.1f} {_MARGIN_L:.1f} {img_y:.1f} cm /Im1 Do Q")
            img_obj_num = 8

    # Footer
    _draw_rect(ops, _MARGIN_L, 48, _CONTENT_W, 0.75, fill_rgb=_HAIRLINE)
    _draw_text(
        ops,
        _MARGIN_L,
        34,
        "Generated by Clearline Obligation Ledger (PDF 1.4). Retain original digital receipt alongside this packet.",
        font="F1",
        size=7.5,
        rgb=_INK_MUTED,
    )

    stream_bytes = zlib.compress("\n".join(ops).encode("latin-1"))

    xobj_entry = f" /XObject << /Im1 {img_obj_num} 0 R >>" if img_obj_num is not None else ""
    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",                                       # 1 Catalog
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",                               # 2 Pages
        (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {_PAGE_W} {_PAGE_H}] "
            f"/Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >>{xobj_entry} >> "
            f"/Contents 7 0 R >>"
        ).encode("ascii"),                                                          # 3 Page
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",                  # 4 F1 Regular
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",             # 5 F2 Bold
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",                    # 6 F3 Mono
        (
            f"<< /Length {len(stream_bytes)} /Filter /FlateDecode >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        ),                                                                          # 7 Content stream
    ]
    if img_obj_num is not None and jpeg_embed is not None:
        raw_jpeg, img_w, img_h = jpeg_embed
        objects.append(
            f"<< /Type /XObject /Subtype /Image /Width {img_w} /Height {img_h} "
            f"/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode "
            f"/Length {len(raw_jpeg)} >>\nstream\n".encode("ascii")
            + raw_jpeg
            + b"\nendstream"
        )                                                                           # 8 JPEG XObject

    return _assemble_pdf(objects)
