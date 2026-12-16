from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt


ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
OUT = ROOT / "TeamBalance_발표자료.pptx"
DEMO_URL = "https://team-balance-omega.vercel.app/"

SW, SH = 13.333, 7.5
NAVY = "19243A"
INK = "202A3D"
BLUE = "455EAD"
BLUE2 = "7289D0"
PALE_BLUE = "EAF0FF"
CREAM = "F8F7F2"
WHITE = "FFFFFF"
MUTED = "6B7587"
LINE = "E2E6EE"
GREEN = "779D70"
PALE_GREEN = "EDF4E9"
VIOLET = "8D79C7"
PALE_VIOLET = "F0ECFA"
AMBER = "D4A750"
PALE_AMBER = "F7F1E4"
RED = "B9635D"
PALE_RED = "F9EBE9"
FONT = "맑은 고딕"


def rgb(hex_value):
    return RGBColor.from_string(hex_value)


prs = Presentation()
prs.slide_width = Inches(SW)
prs.slide_height = Inches(SH)
blank = prs.slide_layouts[6]


def rect(slide, x, y, w, h, fill=WHITE, line=None, radius=True, transparency=0):
    kind = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    sh = slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.fill.solid()
    sh.fill.fore_color.rgb = rgb(fill)
    sh.fill.transparency = transparency
    if line:
        sh.line.color.rgb = rgb(line)
        sh.line.width = Pt(0.8)
    else:
        sh.line.fill.background()
    return sh


def ellipse(slide, x, y, w, h, fill, line=None):
    sh = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.fill.solid()
    sh.fill.fore_color.rgb = rgb(fill)
    if line:
        sh.line.color.rgb = rgb(line)
    else:
        sh.line.fill.background()
    return sh


def line(slide, x1, y1, x2, y2, color=LINE, width=1.2):
    sh = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    sh.line.color.rgb = rgb(color)
    sh.line.width = Pt(width)
    return sh


def text(slide, x, y, w, h, value, size=16, color=INK, bold=False,
         align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.MIDDLE, margin=0.02,
         font=FONT, italic=False, break_lines=True):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.margin_left = Inches(margin)
    tf.margin_right = Inches(margin)
    tf.margin_top = Inches(margin)
    tf.margin_bottom = Inches(margin)
    tf.vertical_anchor = valign
    chunks = value.split("\n") if break_lines else [value]
    for i, chunk in enumerate(chunks):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_before = Pt(0)
        p.space_after = Pt(0)
        p.line_spacing = 1.16
        run = p.add_run()
        run.text = chunk
        run.font.name = font
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.italic = italic
        run.font.color.rgb = rgb(color)
    return box


def pill(slide, x, y, w, label, fill=PALE_BLUE, color=BLUE, h=0.32, size=10):
    rect(slide, x, y, w, h, fill=fill, radius=True)
    text(slide, x + 0.06, y + 0.01, w - 0.12, h - 0.02, label, size=size,
         color=color, bold=True, align=PP_ALIGN.CENTER)


def bullet(slide, x, y, w, label, color=INK, size=13, dot=BLUE, h=0.43):
    ellipse(slide, x, y + 0.15, 0.09, 0.09, dot)
    text(slide, x + 0.2, y, w - 0.2, h, label, size=size, color=color, valign=MSO_ANCHOR.TOP)


def add_header(slide, section, title_text, subtitle=None):
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = rgb(CREAM)
    text(slide, 0.62, 0.23, 3.5, 0.26, "TeamBalance  /  PROJECT 4", 9, color=BLUE, bold=True)
    text(slide, 9.6, 0.23, 3.1, 0.26, section.upper(), 9, color=MUTED,
         bold=True, align=PP_ALIGN.RIGHT)
    text(slide, 0.72, 0.72, 11.9, 0.63, title_text, 27, color=INK, bold=True, valign=MSO_ANCHOR.TOP)
    if subtitle:
        text(slide, 0.75, 1.42, 11.6, 0.48, subtitle, 12.5, color=MUTED, valign=MSO_ANCHOR.TOP)


def footer(slide, n):
    line(slide, 0.65, 7.12, 12.67, 7.12, LINE, 0.8)
    text(slide, 0.68, 7.17, 6, 0.18, "TeamBalance  ·  대학 팀 프로젝트 협업 서비스", 8, color=MUTED)
    text(slide, 12.0, 7.17, 0.62, 0.18, f"{n:02d}", 8, color=BLUE, bold=True, align=PP_ALIGN.RIGHT)


def new_content(section, title_text, subtitle=None):
    slide = prs.slides.add_slide(blank)
    add_header(slide, section, title_text, subtitle)
    return slide


def mini_icon(slide, x, y, label, fill=PALE_BLUE, color=BLUE):
    ellipse(slide, x, y, 0.48, 0.48, fill)
    text(slide, x, y + 0.01, 0.48, 0.45, label, 16, color=color, bold=True, align=PP_ALIGN.CENTER)


# 01 — Cover
s = prs.slides.add_slide(blank)
s.background.fill.solid()
s.background.fill.fore_color.rgb = rgb(NAVY)
ellipse(s, 9.4, -1.4, 5.8, 5.8, BLUE)
ellipse(s, 10.6, 4.7, 4.2, 4.2, GREEN)
rect(s, 0, 0, 7.15, SH, NAVY, radius=False)
text(s, 0.82, 0.62, 3.2, 0.35, "TeamBalance", 17, color=WHITE, bold=True)
pill(s, 0.84, 1.55, 1.45, "PROJECT 4", fill="2B3854", color="C8D2EF", h=0.36, size=10)
text(s, 0.82, 2.17, 5.8, 1.58, "팀 프로젝트의\n역할과 진행을\n한곳에서", 34, color=WHITE, bold=True, valign=MSO_ANCHOR.TOP)
text(s, 0.86, 4.13, 5.25, 0.88,
     "AI 역할 분담부터 과제 제출, 자료 공유와\n팀별 진행 확인까지 연결하는 협업 서비스", 15, color="D6DCE8", valign=MSO_ANCHOR.TOP)
line(s, 0.86, 5.39, 5.75, 5.39, "53617A", 0.8)
text(s, 0.86, 5.62, 3.8, 0.3, "기획 · 개발  김수종", 11, color="D6DCE8")
text(s, 0.86, 6.05, 5.5, 0.28, "교수와 학생의 팀 활동 흐름을 하나로", 10, color="AAB5CA")
rect(s, 7.18, 0.73, 5.52, 5.95, WHITE, radius=True)
s.shapes.add_picture(str(ASSETS / "landing-desktop.png"), Inches(7.26), Inches(0.81), width=Inches(5.36), height=Inches(4.1))
rect(s, 7.68, 4.73, 4.72, 1.35, "F5F7FC", line=LINE, radius=True)
text(s, 7.98, 4.91, 3.8, 0.34, "교수 작업실 미리보기", 13, color=INK, bold=True)
text(s, 7.98, 5.33, 4.03, 0.55, "팀별 진행률 · AI 분담안 · 제출 자료가\n이어지는 프로젝트 화면", 10, color=MUTED, valign=MSO_ANCHOR.TOP)


# 02 — Problem
s = new_content("배경", "팀 프로젝트에서 풀어야 할 네 가지 불편", "협업 도구가 나뉘면 역할·기한·결과물이 따로 관리됩니다.")
problems = [
    ("01", "역할이 모호함", "누가 무엇을 맡았는지\n초기에 정리하기 어렵다.", PALE_BLUE, BLUE),
    ("02", "기여가 한눈에 안 보임", "업무가 어디까지 진행됐는지\n팀원끼리 다시 확인한다.", PALE_AMBER, AMBER),
    ("03", "제출물이 흩어짐", "대화방·메일·클라우드에\n최종 자료가 분산된다.", PALE_VIOLET, VIOLET),
    ("04", "교수 확인이 번거로움", "여러 팀의 진행을\n각각 열어봐야 한다.", PALE_GREEN, GREEN),
]
for i, (num, head, body, bg, fg) in enumerate(problems):
    x = 0.75 + i * 3.13
    rect(s, x, 2.25, 2.82, 3.45, WHITE, line=LINE)
    pill(s, x + 0.22, 2.52, 0.58, num, fill=bg, color=fg, h=0.34, size=10)
    text(s, x + 0.22, 3.14, 2.38, 0.68, head, 17, color=INK, bold=True, valign=MSO_ANCHOR.TOP)
    text(s, x + 0.22, 4.03, 2.34, 0.95, body, 12, color=MUTED, valign=MSO_ANCHOR.TOP)
    line(s, x + 0.22, 5.22, x + 2.58, 5.22, LINE, 0.7)
    text(s, x + 0.22, 5.37, 2.4, 0.2, "팀 작업의 연결이 끊기는 지점", 9, color=fg, bold=True)
rect(s, 0.76, 6.06, 11.98, 0.55, "EDEFF5", radius=True)
text(s, 1.0, 6.13, 11.5, 0.35, "TeamBalance는 방 만들기 → 역할 분담 → 제출 → 공유 → 진행 확인을 한 흐름으로 묶습니다.", 12, color=INK, bold=True)
footer(s, 2)


# 03 — Solution overview
s = new_content("해결 방식", "팀의 시작부터 결과 공유까지, 한 작업실에서", "수업방은 교수와 학생이 함께 쓰고, 독립 팀은 팀장이 운영합니다.")
steps = [("01", "방 만들기", "과제와 마감일"), ("02", "팀 구성", "선택 · 직접 · 랜덤"),
         ("03", "AI 역할 초안", "확인 후 확정"), ("04", "과제 제출", "본문 · 캡처 · 파일"),
         ("05", "진행 확인", "자료실 · 채팅")]
for i, (num, head, sub) in enumerate(steps):
    x = 0.72 + i * 2.52
    rect(s, x, 2.53, 2.1, 2.16, WHITE, line=LINE)
    pill(s, x + 0.2, 2.76, 0.55, num, fill=PALE_BLUE, color=BLUE, h=0.32, size=9)
    text(s, x + 0.2, 3.34, 1.7, 0.46, head, 16, color=INK, bold=True)
    text(s, x + 0.2, 3.93, 1.72, 0.4, sub, 10.5, color=MUTED)
    if i < 4:
        text(s, x + 2.13, 3.24, 0.35, 0.42, "→", 22, color=BLUE2, bold=True, align=PP_ALIGN.CENTER)
rect(s, 0.78, 5.14, 11.73, 1.0, NAVY, radius=True)
text(s, 1.08, 5.33, 2.3, 0.34, "교수 작업실", 13, color=WHITE, bold=True)
text(s, 3.19, 5.33, 2.4, 0.34, "전체 팀 현황을 확인", 11, color="D3DCEC")
line(s, 6.05, 5.36, 6.05, 5.9, "52607A", 1)
text(s, 6.45, 5.33, 2.3, 0.34, "학생 작업실", 13, color=WHITE, bold=True)
text(s, 8.56, 5.33, 3.45, 0.34, "내 팀의 업무와 자료에 집중", 11, color="D3DCEC")
footer(s, 3)


# 04 — Roles and room types
s = new_content("사용자", "사용자에 따라 작업실의 시작이 달라집니다", "가입할 때 교수·학생 계정을 선택하고 학교와 교번 또는 학번으로 로그인합니다.")
for x, color, pale, title, subtitle, rows in [
    (0.77, BLUE, PALE_BLUE, "교수 수업방", "수업 단위로 여러 팀을 운영", [
        "과제 안내와 제출 마감일 등록", "초대 코드 발급 후 학생 참여", "팀 배정과 업무를 관리", "모든 팀의 진행률을 확인"]),
    (6.82, GREEN, PALE_GREEN, "학생 팀방", "교수 없이 팀끼리 프로젝트 진행", [
        "팀장이 방을 만들고 초대 코드 공유", "방을 만든 사람이 팀장으로 시작", "팀장이 역할 분담안을 검토·확정", "팀 업무·자료·채팅을 함께 관리"]),
]:
    rect(s, x, 2.2, 5.72, 4.25, WHITE, line=LINE)
    pill(s, x + 0.27, 2.48, 1.2, "교수 계정" if color == BLUE else "학생 계정", fill=pale, color=color)
    text(s, x + 0.27, 3.03, 4.95, 0.45, title, 20, color=INK, bold=True)
    text(s, x + 0.27, 3.56, 4.9, 0.32, subtitle, 11, color=MUTED)
    for j, item in enumerate(rows):
        bullet(s, x + 0.32, 4.11 + j * 0.48, 5.05, item, size=11, dot=color, h=0.39)
footer(s, 4)


# 05 — Team composition
s = new_content("팀 구성", "팀 배정 방식을 프로젝트 상황에 맞게 선택", "수업방은 교수 설정에 따라 직접 배정·랜덤 배정·학생 자율 선택으로 진행합니다.")
modes = [
    (0.78, "교수 직접 배정", "교수가 학생을 팀에 배치", BLUE, PALE_BLUE, ["학생 목록 확인", "팀별 인원 조정"]),
    (4.88, "랜덤 배정", "참여 학생을 팀에 무작위 배치", VIOLET, PALE_VIOLET, ["팀 수·인원 기준 설정", "버튼으로 배정 실행"]),
    (8.98, "학생 자율 선택", "학생이 원하는 팀을 선택", GREEN, PALE_GREEN, ["참여 가능한 팀 확인", "학생이 직접 합류"]),
]
for x, head, sub, fg, bg, bullets in modes:
    rect(s, x, 2.25, 3.56, 3.78, WHITE, line=LINE)
    mini_icon(s, x + 0.25, 2.55, "↗" if fg == BLUE else ("✦" if fg == VIOLET else "＋"), bg, fg)
    text(s, x + 0.25, 3.19, 3.08, 0.45, head, 17, color=INK, bold=True)
    text(s, x + 0.25, 3.7, 3.0, 0.46, sub, 10.5, color=MUTED, valign=MSO_ANCHOR.TOP)
    line(s, x + 0.25, 4.36, x + 3.3, 4.36, LINE, 0.8)
    bullet(s, x + 0.28, 4.58, 3.0, bullets[0], size=10.5, dot=fg, h=0.35)
    bullet(s, x + 0.28, 5.02, 3.0, bullets[1], size=10.5, dot=fg, h=0.35)
rect(s, 0.83, 6.28, 11.67, 0.42, "EDEFF5", radius=True)
text(s, 1.02, 6.31, 11.2, 0.3, "독립 팀방은 팀장이 초대한 팀원이 코드로 참여하고, 팀장이 팀 운영을 맡습니다.", 10, color=INK, bold=True)
footer(s, 5)


# 06 — AI assignment
s = new_content("AI 역할 분담", "AI는 역할 분담의 초안을 만들고, 사람이 확정합니다", "과제에 맞춘 제안으로 시작하되 최종 업무는 교수 또는 팀장이 검토합니다.")
rect(s, 0.78, 2.22, 3.08, 3.5, WHITE, line=LINE)
pill(s, 1.02, 2.47, 1.08, "입력 정보", fill=PALE_BLUE, color=BLUE)
text(s, 1.02, 3.03, 2.55, 0.4, "팀 상황과 과제", 16, color=INK, bold=True)
for j, label in enumerate(["과제 안내 · 마감일", "팀원의 선호 역할", "가용 시간", "미완료 업무"]):
    bullet(s, 1.06, 3.65 + j * 0.43, 2.55, label, size=10.5, dot=BLUE, h=0.35)
text(s, 1.04, 5.38, 2.54, 0.22, "이름·이메일 대신 임시 ID 사용", 8.5, color=MUTED)

rect(s, 4.42, 3.08, 1.62, 1.48, NAVY, radius=True)
text(s, 4.55, 3.31, 1.34, 0.35, "Gemini", 17, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
text(s, 4.57, 3.78, 1.31, 0.48, "역할·시간\n초안 생성", 10, color="D9E0ED", align=PP_ALIGN.CENTER)
text(s, 3.98, 3.52, 0.37, 0.48, "→", 21, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
text(s, 6.12, 3.52, 0.37, 0.48, "→", 21, color=BLUE, bold=True, align=PP_ALIGN.CENTER)

rect(s, 6.58, 2.22, 3.03, 3.5, WHITE, line=LINE)
pill(s, 6.82, 2.47, 1.08, "결과 초안", fill=PALE_VIOLET, color=VIOLET)
text(s, 6.82, 3.03, 2.47, 0.4, "업무 카드 제안", 16, color=INK, bold=True)
for j, (head, who) in enumerate([("자료 조사", "담당자 A"), ("화면 기획", "담당자 B"), ("결과 검토", "담당자 C")]):
    rect(s, 6.84, 3.58 + j * 0.58, 2.45, 0.45, "F5F6FA", radius=True)
    text(s, 6.98, 3.62 + j * 0.58, 1.45, 0.28, head, 9.5, color=INK, bold=True)
    text(s, 8.52, 3.62 + j * 0.58, 0.63, 0.28, who, 8, color=MUTED, align=PP_ALIGN.RIGHT)

rect(s, 9.98, 2.22, 2.55, 3.5, PALE_GREEN, radius=True)
mini_icon(s, 10.24, 2.54, "✓", WHITE, GREEN)
text(s, 10.24, 3.21, 2.03, 0.56, "확인 후\n진행판에 반영", 16, color=INK, bold=True, valign=MSO_ANCHOR.TOP)
text(s, 10.25, 4.47, 2.02, 0.68, "업무 내용·담당자·\n예상 시간을 살펴보고\n수정하거나 확정", 10, color=MUTED, valign=MSO_ANCHOR.TOP)
rect(s, 0.83, 6.05, 11.67, 0.56, "F2EEE3", radius=True)
text(s, 1.05, 6.14, 11.2, 0.34, "AI 응답은 과제로 자동 등록되지 않습니다. 제안을 확인하고 확정한 뒤 팀 업무로 사용합니다.", 10, color="725A2D", bold=True)
footer(s, 6)


# 07 — Task and submission
s = new_content("과제 제출", "업무 카드에서 내용을 작성하고 제출까지", "담당자는 업무를 열어 결과를 작성하고, 캡처 이미지는 본문에 붙여 넣을 수 있습니다.")
# mock task view
rect(s, 0.78, 2.15, 7.17, 4.45, WHITE, line=LINE)
rect(s, 0.78, 2.15, 7.17, 0.48, "F1F3F8", radius=True)
text(s, 1.03, 2.23, 4.8, 0.28, "1팀 진행판  /  업무 열기", 10, color=MUTED, bold=True)
pill(s, 6.53, 2.23, 1.13, "제출 전", fill=PALE_AMBER, color=AMBER, h=0.28, size=8)
text(s, 1.05, 2.91, 5.55, 0.38, "웹페이지 UI 설계하기", 17, color=INK, bold=True)
text(s, 1.05, 3.32, 5.7, 0.3, "담당자  김수종     ·     마감  12월 18일", 9.5, color=MUTED)
line(s, 1.04, 3.72, 7.62, 3.72, LINE, 0.8)
text(s, 1.06, 3.86, 2, 0.28, "과제 제출", 11, color=INK, bold=True)
rect(s, 1.04, 4.22, 6.63, 1.54, "FCFCFE", line=LINE, radius=False)
rect(s, 1.04, 4.22, 6.63, 0.32, "F4F5F9", radius=False)
text(s, 1.18, 4.24, 5.9, 0.23, "B    I    U     왼쪽   가운데   오른쪽     • 글머리", 8.5, color=MUTED, bold=True)
text(s, 1.2, 4.7, 5.9, 0.32, "작업 결과를 적고 캡처 이미지를 붙여 넣습니다.", 10, color="8A91A0")
rect(s, 1.2, 5.14, 1.2, 0.43, "E9EDFA", radius=True)
text(s, 1.31, 5.18, 0.99, 0.32, "화면 캡처", 8, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
rect(s, 1.04, 5.92, 4.45, 0.43, "F6F7FA", line=LINE, radius=True)
text(s, 1.2, 5.98, 3.9, 0.27, "첨부 파일  ·  결과물.png     + 파일 찾기", 8.5, color=MUTED)
rect(s, 6.1, 5.89, 1.56, 0.48, BLUE, radius=True)
text(s, 6.2, 5.97, 1.36, 0.28, "제출하기", 9, color=WHITE, bold=True, align=PP_ALIGN.CENTER)

rect(s, 8.3, 2.15, 4.25, 4.45, PALE_BLUE, radius=True)
text(s, 8.66, 2.55, 3.56, 0.43, "제출 흐름", 16, color=INK, bold=True)
for i, (a, b) in enumerate([
    ("업무 열기", "담당자와 조건 확인"),
    ("본문 작성", "서식·목록·캡처 삽입"),
    ("파일 첨부", "결과물을 함께 제출"),
    ("팀에 공유", "제출물이 팀 자료실에 표시"),
]):
    yy = 3.2 + i * 0.7
    ellipse(s, 8.68, yy + 0.02, 0.36, 0.36, BLUE if i < 3 else GREEN)
    text(s, 8.68, yy + 0.02, 0.36, 0.34, str(i + 1), 9, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
    text(s, 9.2, yy - 0.01, 2.8, 0.3, a, 11, color=INK, bold=True)
    text(s, 9.2, yy + 0.31, 2.9, 0.27, b, 8.5, color=MUTED)
footer(s, 7)


# 08 — Shared files
s = new_content("자료 공유", "제출 자료와 팀 파일을 자료실에서 함께", "파일은 올린 사람과 등록 시각을 표시하고, 팀원은 내려받을 수 있습니다.")
rect(s, 0.78, 2.15, 7.18, 4.32, WHITE, line=LINE)
text(s, 1.08, 2.43, 4.3, 0.37, "팀 자료실", 17, color=INK, bold=True)
text(s, 1.08, 2.86, 4.8, 0.28, "업무 제출 파일과 팀 공용 자료", 9.5, color=MUTED)
rect(s, 6.23, 2.42, 1.34, 0.42, WHITE, line=LINE, radius=True)
text(s, 6.31, 2.49, 1.18, 0.25, "+ 파일 올리기", 8.5, color=INK, bold=True, align=PP_ALIGN.CENTER)
line(s, 1.06, 3.34, 7.65, 3.34, LINE, 0.8)
files = [("▧", "화면설계_최종.png", "김수종 · 428KB", "12.16  15:42"),
         ("▧", "발표자료_초안.pptx", "이지은 · 396KB", "12.16  14:08"),
         ("▧", "기획서_수정본.pdf", "박민호 · 512KB", "12.15  22:19")]
for i, (icon, name, owner, time_str) in enumerate(files):
    yy = 3.54 + i * 0.83
    mini_icon(s, 1.08, yy + 0.08, icon, PALE_BLUE, BLUE)
    text(s, 1.72, yy + 0.02, 3.1, 0.3, name, 10.5, color=INK, bold=True)
    text(s, 1.72, yy + 0.37, 2.9, 0.23, owner + "   ·   " + time_str, 8.5, color=MUTED)
    rect(s, 5.62, yy + 0.1, 1.15, 0.39, WHITE, line=LINE, radius=True)
    text(s, 5.68, yy + 0.16, 1.03, 0.25, "↓ 다운로드", 8, color=INK, bold=True, align=PP_ALIGN.CENTER)
    text(s, 6.94, yy + 0.14, 0.56, 0.28, "삭제", 8.5, color=RED, bold=True, align=PP_ALIGN.CENTER)
    if i < 2:
        line(s, 1.06, yy + 0.75, 7.65, yy + 0.75, LINE, 0.6)

rect(s, 8.33, 2.15, 4.23, 4.32, NAVY, radius=True)
text(s, 8.7, 2.56, 3.5, 0.42, "자료 권한", 16, color=WHITE, bold=True)
for i, (head, body, tone) in enumerate([
    ("팀원", "팀 자료 내려받기", "BFCDF5"),
    ("자료 등록자", "자신이 올린 파일 삭제", "CFE5C9"),
    ("업무 카드", "연결된 제출 자료도 함께 반영", "E6D8F3"),
]):
    yy = 3.28 + i * 0.82
    ellipse(s, 8.72, yy + 0.03, 0.18, 0.18, tone)
    text(s, 9.06, yy - 0.02, 2.8, 0.26, head, 10.5, color=WHITE, bold=True)
    text(s, 9.06, yy + 0.3, 3.0, 0.27, body, 9, color="CCD5E4")
text(s, 8.72, 5.93, 3.3, 0.24, "누가 올렸는지, 언제 올렸는지 확인", 8.5, color="AAB7CB")
footer(s, 8)


# 09 — Progress & chat
s = new_content("진행 확인", "교수는 전체를 보고, 학생은 자기 팀에 집중", "권한과 화면을 역할에 따라 나눠 필요한 정보를 빠르게 찾습니다.")
rect(s, 0.78, 2.15, 7.05, 4.42, WHITE, line=LINE)
pill(s, 1.06, 2.42, 1.26, "교수 화면", fill=PALE_BLUE, color=BLUE)
text(s, 1.06, 2.96, 5.5, 0.34, "팀별 진행 현황", 16, color=INK, bold=True)
text(s, 1.06, 3.35, 5.8, 0.27, "완료 업무 · 담당자 · 진행률을 한 화면에서", 9.5, color=MUTED)
teams = [("1팀", "2 / 4", 0.5, BLUE), ("2팀", "1 / 4", 0.25, GREEN), ("3팀", "3 / 4", 0.75, VIOLET)]
for i, (name, count, frac, tone) in enumerate(teams):
    yy = 3.91 + i * 0.73
    rect(s, 1.05, yy, 6.3, 0.57, "F8F9FC", radius=True)
    text(s, 1.23, yy + 0.12, 0.62, 0.29, name, 10, color=INK, bold=True)
    text(s, 2.06, yy + 0.12, 0.7, 0.29, count, 8.5, color=MUTED)
    rect(s, 2.99, yy + 0.2, 3.48, 0.15, "E4E8F0", radius=True)
    rect(s, 2.99, yy + 0.2, 3.48 * frac, 0.15, tone, radius=True)
    text(s, 6.62, yy + 0.1, 0.48, 0.31, f"{int(frac*100)}%", 9, color=tone, bold=True, align=PP_ALIGN.RIGHT)

rect(s, 8.16, 2.15, 4.4, 4.42, WHITE, line=LINE)
pill(s, 8.44, 2.42, 1.12, "채팅", fill=PALE_GREEN, color=GREEN)
text(s, 8.44, 2.96, 3.6, 0.34, "업무 옆에서 바로 소통", 15, color=INK, bold=True)
for i, (speaker, msg, incoming) in enumerate([
    ("팀원", "기획 화면 올렸어요!", True),
    ("나", "확인했어요. 자료실에도 있어요.", False),
    ("교수", "이번 주까지 제출 상황 확인해 주세요.", True),
]):
    yy = 3.65 + i * 0.73
    bx = 8.47 if incoming else 9.42
    bw = 3.45 if incoming else 2.76
    rect(s, bx, yy, bw, 0.57, "F1F3F8" if incoming else PALE_BLUE, radius=True)
    text(s, bx + 0.14, yy + 0.04, bw - 0.28, 0.19, speaker, 7.5, color=MUTED, bold=True)
    text(s, bx + 0.14, yy + 0.25, bw - 0.28, 0.24, msg, 8.2, color=INK)
rect(s, 8.46, 5.99, 3.57, 0.34, "F6F7FA", line=LINE, radius=True)
text(s, 8.58, 6.03, 3.3, 0.25, "팀 전체  ·  팀원 1:1  ·  교수:팀", 8, color=MUTED, align=PP_ALIGN.CENTER)
footer(s, 9)


# 10 — Interface / responsive screenshots
s = new_content("화면 설계", "한눈에 읽히는 작업실, 화면 크기에 맞춰", "랜딩 화면의 미리보기는 조작 없이 사용 흐름을 안내하고, 작업 화면은 반응형으로 구성합니다.")
rect(s, 0.72, 2.12, 7.38, 4.47, WHITE, line=LINE)
s.shapes.add_picture(str(ASSETS / "landing-desktop.png"), Inches(0.8), Inches(2.2), width=Inches(7.22), height=Inches(4.25))
rect(s, 8.45, 2.08, 2.37, 4.56, NAVY, radius=True)
s.shapes.add_picture(str(ASSETS / "landing-mobile.png"), Inches(8.55), Inches(2.2), width=Inches(2.17), height=Inches(4.4))
rect(s, 10.98, 2.25, 1.55, 3.97, PALE_BLUE, radius=True)
text(s, 11.16, 2.58, 1.21, 0.67, "모바일\n첫 화면", 13, color=INK, bold=True, valign=MSO_ANCHOR.TOP)
for i, label in enumerate(["큰 제목과\n한 가지 주요 행동", "사용 흐름을\n스크롤로 안내", "팀별 정보는\n카드로 정리"]):
    yy = 3.46 + i * 0.78
    ellipse(s, 11.17, yy + 0.02, 0.17, 0.17, BLUE if i < 2 else GREEN)
    text(s, 11.42, yy - 0.03, 0.96, 0.53, label, 8.3, color=MUTED, valign=MSO_ANCHOR.TOP)
text(s, 0.86, 6.69, 7.2, 0.22, "화면 예시: 랜딩 페이지에서 보는 교수 작업실·모바일 미리보기", 8, color=MUTED)
footer(s, 10)


# 11 — Architecture
s = new_content("기술 구성", "웹 화면·데이터·AI 요청을 분리한 구조", "비밀키는 브라우저 코드에 두지 않고 Worker 환경에 보관합니다.")
nodes = [
    (0.8, "React + Vite", "TeamBalance 웹 화면\n로그인 · 팀 작업실", BLUE, PALE_BLUE),
    (4.23, "Cloudflare Worker", "팀 데이터 요청 검증\nGemini 호출 중계", NAVY, "E9EDF5"),
    (8.02, "Firebase", "Authentication\nFirestore 데이터", AMBER, PALE_AMBER),
    (8.02, "Gemini API", "과제 기반\n역할 분담 초안", GREEN, PALE_GREEN),
]
for x, head, body, fg, bg in nodes:
    y = 2.55 if head != "Gemini API" else 4.53
    h = 1.28 if head != "Gemini API" else 1.16
    rect(s, x, y, 2.75 if x < 8 else 3.38, h, WHITE, line=LINE)
    pill(s, x + 0.2, y + 0.16, 1.28 if len(head) < 15 else 1.7, head, fill=bg, color=fg, h=0.31, size=8)
    text(s, x + 0.2, y + 0.6, 2.45 if x < 8 else 2.95, 0.48, body, 9.5, color=MUTED, valign=MSO_ANCHOR.TOP)
text(s, 3.58, 2.93, 0.46, 0.34, "→", 21, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
text(s, 7.26, 2.93, 0.48, 0.34, "↔", 21, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
line(s, 5.57, 3.9, 5.57, 5.02, "AAB5CA", 1.4)
text(s, 5.75, 4.23, 1.95, 0.34, "역할 분담 요청만 전달", 8.3, color=MUTED)
line(s, 6.7, 4.83, 7.72, 4.83, "AAB5CA", 1.4)
text(s, 6.84, 4.43, 0.77, 0.24, "API 요청", 8, color=MUTED)
rect(s, 0.81, 6.1, 11.63, 0.49, "EDEFF5", radius=True)
text(s, 1.03, 6.18, 11.2, 0.28, "배포: Vercel 웹 앱  ·  Firebase 계정·데이터  ·  Worker 서버 측 Gemini 키 관리", 10, color=INK, bold=True)
footer(s, 11)


# 12 — Demo scenario
s = new_content("시연", "발표에서는 이 순서로 핵심 흐름을 보여줍니다", "교수 계정 하나와 학생 계정 두 개를 준비하면 방 생성부터 제출까지 이어서 시연할 수 있습니다.")
demo = [
    ("01", "교수 로그인", "새 수업방을 만들고\n과제·마감일 입력", BLUE),
    ("02", "코드 참여", "학생 계정으로 방에 들어와\n팀 배정 확인", VIOLET),
    ("03", "AI 초안", "역할 분담안 생성 후\n담당자·시간 검토", GREEN),
    ("04", "업무 제출", "본문과 캡처·파일을\n작성해 제출", AMBER),
    ("05", "진행 확인", "교수 화면·자료실·채팅에서\n팀 결과 확인", BLUE),
]
for i, (num, head, body, tone) in enumerate(demo):
    x = 0.78 + i * 2.51
    ellipse(s, x + 0.71, 2.43, 0.56, 0.56, tone)
    text(s, x + 0.71, 2.47, 0.56, 0.45, num, 10, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
    if i < 4:
        line(s, x + 1.31, 2.72, x + 2.43, 2.72, "CAD2E0", 1.5)
    rect(s, x, 3.29, 2.0, 1.88, WHITE, line=LINE)
    text(s, x + 0.17, 3.52, 1.66, 0.38, head, 14, color=INK, bold=True, align=PP_ALIGN.CENTER)
    text(s, x + 0.16, 4.08, 1.68, 0.73, body, 9.2, color=MUTED, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.TOP)
rect(s, 0.81, 5.69, 11.72, 0.68, NAVY, radius=True)
text(s, 1.08, 5.84, 2.26, 0.31, "시연 계정 준비", 11, color=WHITE, bold=True)
text(s, 3.25, 5.84, 8.8, 0.31, "교수 1명 · 학생 2명 · 과제 예시 1개 · 테스트 파일 1개", 10, color="D6DEEB")
footer(s, 12)


# 13 — Value, caveats, roadmap
s = new_content("기대 효과", "작업을 투명하게 만들고, AI는 검토 가능한 제안으로", "현재 기능의 역할과 다음에 검증할 내용을 함께 정리합니다.")
rect(s, 0.78, 2.16, 5.78, 3.95, PALE_GREEN, radius=True)
text(s, 1.12, 2.5, 4.95, 0.38, "기대하는 변화", 17, color=INK, bold=True)
for i, item in enumerate([
    "업무 담당과 제출 기준을 팀 안에 명확히 공유",
    "교수는 팀별 진행 상황을 모아 확인",
    "제출 파일과 팀 자료를 한 공간에 축적",
    "역할 분담 논의를 초안에서 빠르게 시작",
]):
    bullet(s, 1.14, 3.16 + i * 0.58, 4.95, item, size=10.5, dot=GREEN, h=0.46)
rect(s, 6.8, 2.16, 5.74, 3.95, WHITE, line=LINE)
text(s, 7.14, 2.5, 4.92, 0.38, "운영 시 확인할 점", 17, color=INK, bold=True)
for i, (head, body) in enumerate([
    ("AI 제안", "담당자가 적절한지 사람이 검토"),
    ("사용량", "Gemini API 요청 한도·사용량 확인"),
    ("첨부", "현재 파일 크기 제한을 안내"),
    ("다음 단계", "팀 사용자 시연 후 혼동 지점 개선"),
]):
    yy = 3.12 + i * 0.63
    text(s, 7.15, yy, 1.0, 0.27, head, 9.5, color=BLUE, bold=True)
    text(s, 8.25, yy, 3.8, 0.3, body, 9.5, color=MUTED)
rect(s, 0.82, 6.34, 11.68, 0.42, "F2EEE3", radius=True)
text(s, 1.03, 6.39, 11.25, 0.3, "향후 개선: AI 입력을 간결하게 다듬고, 요청 한도와 결과 품질을 점검하며 LMS 연동 가능성을 검토", 9.5, color="725A2D", bold=True)
footer(s, 13)


# 14 — Closing
s = prs.slides.add_slide(blank)
s.background.fill.solid()
s.background.fill.fore_color.rgb = rgb(NAVY)
ellipse(s, 9.5, -1.6, 5.4, 5.4, BLUE)
ellipse(s, 10.5, 4.9, 4.7, 4.7, GREEN)
text(s, 0.88, 0.72, 3.2, 0.38, "TeamBalance", 17, color=WHITE, bold=True)
pill(s, 0.89, 1.62, 1.22, "한 줄 요약", fill="2B3854", color="C8D2EF", h=0.34, size=9)
text(s, 0.86, 2.2, 7.3, 1.45, "팀이 함께 일한 과정이\n결과물까지 이어지도록", 31, color=WHITE, bold=True, valign=MSO_ANCHOR.TOP)
text(s, 0.9, 4.15, 6.5, 0.72, "역할 분담 · 업무 제출 · 자료 공유 · 팀별 진행 확인", 14, color="D6DCE8")
rect(s, 0.9, 5.27, 5.85, 0.68, "2B3854", radius=True)
tb = text(s, 1.12, 5.42, 5.4, 0.35, DEMO_URL, 13, color="DCE5FF", bold=True)
for p in tb.text_frame.paragraphs:
    for r in p.runs:
        r.hyperlink.address = DEMO_URL
text(s, 0.9, 6.24, 5.9, 0.35, "질문 감사합니다", 12, color="AEBBD1")
rect(s, 7.63, 1.13, 4.73, 4.95, WHITE, radius=True)
s.shapes.add_picture(str(ASSETS / "landing-mobile.png"), Inches(8.77), Inches(1.26), width=Inches(2.18), height=Inches(4.72))
text(s, 7.98, 6.35, 4.1, 0.28, "교수와 학생의 팀 프로젝트 작업실", 9, color="D6DCE8", align=PP_ALIGN.CENTER)


prs.core_properties.title = "TeamBalance 발표자료"
prs.core_properties.subject = "대학 팀 프로젝트 역할 분담 및 협업 서비스"
prs.core_properties.author = "김수종"
prs.core_properties.keywords = "TeamBalance, 팀 프로젝트, AI 역할 분담"
prs.save(OUT)
print(f"Saved {OUT} ({len(prs.slides)} slides)")
