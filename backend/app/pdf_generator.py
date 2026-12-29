from datetime import UTC, datetime
from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models import User, Warranty

BRAND_HEX = colors.HexColor("#0F4C5C")
INK_PRIMARY = colors.HexColor("#0F172A")
INK_SECONDARY = colors.HexColor("#475569")
HAIRLINE = colors.HexColor("#E2E8F0")
CANVAS = colors.HexColor("#F8FAFC")


def build_claim_pdf_bytes(warranty: Warranty, user: User) -> bytes:
    """Generate an institutional Swiss-fintech Warranty Claim Packet PDF via ReportLab."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=LETTER,
        leftMargin=0.7 * inch,
        rightMargin=0.7 * inch,
        topMargin=0.7 * inch,
        bottomMargin=0.7 * inch,
        title=f"Clearline Claim Packet - {warranty.item_name}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CLTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=INK_PRIMARY,
        spaceAfter=4,
    )
    eyebrow_style = ParagraphStyle(
        "CLEyebrow",
        parent=styles["Normal"],
        fontName="Courier-Bold",
        fontSize=8.5,
        textColor=BRAND_HEX,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "CLBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=14,
        textColor=INK_SECONDARY,
    )
    section_style = ParagraphStyle(
        "CLSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=10.5,
        textColor=INK_PRIMARY,
        spaceBefore=14,
        spaceAfter=6,
    )

    generated_at = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    packet_ref = f"CLM-{str(warranty.id).split('-')[0].upper()}"
    price_str = f"{warranty.currency} {warranty.purchase_price_cents / 100:,.2f}"

    story = [
        Paragraph("CLEARLINE · WARRANTY CLAIM PACKET", eyebrow_style),
        Paragraph(warranty.item_name, title_style),
        Paragraph(
            f"Packet Ref: {packet_ref} &nbsp;|&nbsp; Compiled: {generated_at} &nbsp;|&nbsp; "
            f"Holder: {user.full_name} ({user.email})",
            body_style,
        ),
        Spacer(1, 14),
    ]

    # Horizontal accent rule
    rule = Table([[""]], colWidths=[7.1 * inch], rowHeights=[2])
    rule.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), BRAND_HEX)]))
    story.append(rule)
    story.append(Spacer(1, 10))

    story.append(Paragraph("Asset &amp; Serial Identification", section_style))
    asset_rows = [
        ["Field", "Value"],
        ["Item Name", warranty.item_name],
        ["Brand / Manufacturer", warranty.brand or "Unspecified"],
        ["Model Number", warranty.model_number or "—"],
        ["Serial Number", warranty.serial_number],
        ["Merchant", warranty.merchant or "Direct Retail"],
    ]
    asset_table = Table(asset_rows, colWidths=[2.3 * inch, 4.8 * inch])
    asset_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), CANVAS),
                ("TEXTCOLOR", (0, 0), (-1, 0), INK_PRIMARY),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("FONTNAME", (0, 1), (0, -1), "Helvetica"),
                ("TEXTCOLOR", (0, 1), (0, -1), INK_SECONDARY),
                ("FONTNAME", (1, 1), (1, -1), "Courier"),
                ("TEXTCOLOR", (1, 1), (1, -1), INK_PRIMARY),
                ("GRID", (0, 0), (-1, -1), 0.5, HAIRLINE),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(asset_table)

    story.append(Paragraph("Purchase &amp; Coverage Window", section_style))
    cov_rows = [
        ["Field", "Value"],
        ["Purchase Price", price_str],
        ["Purchase Date", warranty.purchase_date.isoformat()],
        ["Return Window Cutoff", warranty.return_window_end.isoformat() if warranty.return_window_end else "—"],
        ["Warranty Expiry Date", warranty.warranty_expiry_date.isoformat()],
        [
            "Proof of Purchase",
            f"Attached ({warranty.receipt_mime_type}, key {warranty.receipt_storage_key})"
            if warranty.receipt_storage_key
            else "No receipt file attached",
        ],
    ]
    cov_table = Table(cov_rows, colWidths=[2.3 * inch, 4.8 * inch])
    cov_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), CANVAS),
                ("TEXTCOLOR", (0, 0), (-1, 0), INK_PRIMARY),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("FONTNAME", (0, 1), (0, -1), "Helvetica"),
                ("TEXTCOLOR", (0, 1), (0, -1), INK_SECONDARY),
                ("FONTNAME", (1, 1), (1, -1), "Courier"),
                ("TEXTCOLOR", (1, 1), (1, -1), INK_PRIMARY),
                ("GRID", (0, 0), (-1, -1), 0.5, HAIRLINE),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(cov_table)

    story.append(Paragraph("Claim Notes", section_style))
    notes_box = Table(
        [[Paragraph(warranty.notes or "No additional inspection notes recorded.", body_style)]],
        colWidths=[7.1 * inch],
    )
    notes_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CANVAS),
                ("BOX", (0, 0), (-1, -1), 0.5, HAIRLINE),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(notes_box)

    story.append(Spacer(1, 22))
    story.append(
        Paragraph(
            "Generated by Clearline Obligation Ledger. Retain original digital receipt alongside this packet when submitting a manufacturer or retail warranty claim.",
            ParagraphStyle("CLFoot", parent=body_style, fontSize=8, textColor=colors.HexColor("#64748B")),
        )
    )

    doc.build(story)
    return buffer.getvalue()
