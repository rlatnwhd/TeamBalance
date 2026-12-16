from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt


ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
OUT = ROOT / "TeamBalance_Final.pptx"
DEMO_URL = "https://team-balance-omega.vercel.app/"
SW, SH = 13.333, 7.5

# Visual system follows the project's initial brief.
GREEN = "244B42"
BG = "F7F8F5"
AMBER = "B45309"
INK = "202924"
MUTED = "66726B"
LINE = "D9E0DB"
PALE_GREEN = "E8EEEA"
PALE_AMBER = "F5EDE3"
WHITE = "FFFFFF"
SAGE = "9AAFA4"
BAR_BG = "E3E8E4"
FONT = "맑은 고딕"


def rgb(value):
    return RGBColor.from_string(value)


prs = Presentation()
prs.slide_width = Inches(SW)
prs.slide_height = Inches(SH)
blank = prs.slide_layouts[6]


def rect(slide, x, y, w, h, fill=WHITE, line_color=None, rounded=False, line_width=0.8):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = rgb(fill)
    if line_color:
        shape.line.color.rgb = rgb(line_color)
        shape.line.width = Pt(line_width)
        if rounded:
            try:
                shape.adjustments[0] = 0.08
            except (IndexError, ValueError):
                pass
    else:
        shape.line.fill.background()
    return shape


def rule(slide, x1, y1, x2, y2, color=LINE, width=0.8):
    shape = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    shape.line.color.rgb = rgb(color)
    shape.line.width = Pt(width)
    return shape


def dot(slide, x, y, d, color):
    shape = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(d), Inches(d))
    shape.fill.solid()
    shape.fill.fore_color.rgb = rgb(color)
    shape.line.fill.background()
    return shape


def txt(slide, x, y, w, h, value, size=14, color=INK, bold=False,
        align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.MIDDLE, margin=0.02,
        font=FONT, italic=False, link=None):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.clear()
    frame.word_wrap = True
    frame.margin_left = Inches(margin)
    frame.margin_right = Inches(margin)
    frame.margin_top = Inches(margin)
    frame.margin_bottom = Inches(margin)
    frame.vertical_anchor = valign
    for i, row in enumerate(value.split("\n")):
        p = frame.paragraphs[0] if i == 0 else frame.add_paragraph()
        p.alignment = align
        p.space_before = Pt(0)
        p.space_after = Pt(0)
        p.line_spacing = 1.12
        run = p.add_run()
        run.text = row
        run.font.name = font
        # Projector readability: boost labels and body copy; preserve display titles.
        run.font.size = Pt(size * 1.32 if size < 16 else size)
        run.font.bold = bold
        run.font.italic = italic
        run.font.color.rgb = rgb(color)
        if link:
            run.hyperlink.address = link
    return box


def label(slide, x, y, value, color=GREEN, width=1.8):
    txt(slide, x, y, width, 0.24, value.upper(), 8.5, color, True)


def header(slide, number, section, title, subtitle=None):
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = rgb(BG)
    txt(slide, 0.68, 0.26, 2.7, 0.24, "TEAM BALANCE   /   PROJECT 4", 8, GREEN, True)
    txt(slide, 9.3, 0.26, 3.3, 0.24, section.upper(), 8, MUTED, True, PP_ALIGN.RIGHT)
    rect(slide, 0.68, 0.68, 0.08, 0.54, GREEN)
    txt(slide, 0.91, 0.63, 11.8, 0.62, title, 26, INK, True, valign=MSO_ANCHOR.TOP)
    if subtitle:
        txt(slide, 0.92, 1.31, 11.7, 0.34, subtitle, 11.5, MUTED, valign=MSO_ANCHOR.TOP)
    rule(slide, 0.68, 7.08, 12.66, 7.08, LINE, 0.7)
    txt(slide, 0.7, 7.13, 5.5, 0.19, "TeamBalance  ·  팀 프로젝트 분담·진행 관리", 7.5, MUTED)
    txt(slide, 12.1, 7.13, 0.5, 0.19, f"{number:02d}", 8, GREEN, True, PP_ALIGN.RIGHT)


def content(number, section, title, subtitle=None):
    slide = prs.slides.add_slide(blank)
    header(slide, number, section, title, subtitle)
    return slide


def small_tag(slide, x, y, value, w=1.12, fill=PALE_GREEN, fg=GREEN):
    rect(slide, x, y, w, 0.31, fill, rounded=True)
    txt(slide, x + 0.06, y + 0.02, w - 0.12, 0.25, value, 8.2, fg, True, PP_ALIGN.CENTER)


def bar(slide, x, y, w, pct, color=GREEN, h=0.13):
    rect(slide, x, y, w, h, BAR_BG)
    rect(slide, x, y, w * pct / 100, h, color)


def screen_frame(slide, x, y, w, h, step, title):
    rect(slide, x, y, w, h, WHITE, line_color=LINE)
    rect(slide, x, y, w, 0.38, GREEN)
    txt(slide, x + 0.18, y + 0.06, 1.55, 0.24, "TeamBalance", 9.2, WHITE, True)
    txt(slide, x + w - 2.25, y + 0.06, 2.02, 0.24, "내 프로젝트     팀방", 7.5, "E8EEEA", align=PP_ALIGN.RIGHT)
    txt(slide, x + 0.2, y + 0.53, w - 0.4, 0.23, f"{step}   /   {title}", 8.2, AMBER, True)
    return x + 0.2, y + 0.86, w - 0.4, h - 1.02


def field(slide, x, y, w, title, value, h=0.43):
    txt(slide, x, y, w, 0.19, title, 7.6, MUTED, True)
    rect(slide, x, y + 0.22, w, h, WHITE, line_color=LINE)
    txt(slide, x + 0.11, y + 0.25, w - 0.22, h - 0.06, value, 8.7, INK)


# 01 Cover: warm editorial layout, no decorative gradients or generic dashboard image.
s = prs.slides.add_slide(blank)
s.background.fill.solid()
s.background.fill.fore_color.rgb = rgb(BG)
rect(s, 8.05, 0, 5.283, 7.5, GREEN)
txt(s, 0.76, 0.58, 3.6, 0.32, "TEAM BALANCE   /   PROJECT 4", 9, GREEN, True)
txt(s, 0.76, 1.47, 6.8, 0.37, "AI 기반 대학생 팀플 업무 분배·진행 관리", 11, AMBER, True)
txt(s, 0.73, 2.04, 6.9, 1.7, "과제 안내문 하나로\n팀의 일을 나누고\n함께 완성합니다", 32, INK, True, valign=MSO_ANCHOR.TOP)
rule(s, 0.78, 4.23, 6.95, 4.23, LINE, 1)
txt(s, 0.8, 4.48, 6.2, 0.76, "작업을 세분화하고 예상 시간과 가용 시간을 비교해\n팀이 검토·수정·합의하는 분담안을 만듭니다.", 13, MUTED, valign=MSO_ANCHOR.TOP)
txt(s, 0.8, 6.38, 4.6, 0.31, "기획 · 개발   김수종", 10, GREEN, True)
txt(s, 0.8, 6.77, 3.8, 0.23, "2026  ·  프로젝트 발표", 8.5, MUTED)

# Cover's compact board motif.
txt(s, 8.56, 0.68, 3.9, 0.31, "팀 분담안 미리보기", 11, "E6EEE9", True)
txt(s, 8.56, 1.14, 3.7, 0.28, "인공지능 활용 사례 조사", 14, WHITE, True)
txt(s, 8.56, 1.51, 3.8, 0.25, "4개 작업   ·   4명   ·   13시간", 8.5, "D3DED7")
rule(s, 8.56, 1.92, 12.67, 1.92, "688279", 0.7)
cover_rows = [("자료 조사", "A", "3h", 75), ("보고서", "B", "3.5h", 70),
              ("PPT 제작", "C", "3.5h", 70), ("발표 준비", "D", "3h", 75)]
for i, (task, person, hours, pct) in enumerate(cover_rows):
    yy = 2.18 + i * 0.84
    txt(s, 8.58, yy, 1.7, 0.26, task, 9, WHITE, True)
    txt(s, 10.38, yy, 0.4, 0.26, person, 8.3, "E6EEE9", True, PP_ALIGN.CENTER)
    txt(s, 10.85, yy, 0.55, 0.26, hours, 8, "D3DED7", align=PP_ALIGN.RIGHT)
    bar(s, 11.57, yy + 0.08, 0.84, pct, color=AMBER, h=0.09)
    txt(s, 12.44, yy, 0.38, 0.25, f"{pct}%", 7.4, "E6EEE9", align=PP_ALIGN.RIGHT)
rule(s, 8.56, 5.71, 12.67, 5.71, "688279", 0.7)
txt(s, 8.57, 5.95, 3.95, 0.52, "AI가 제안하고, 팀이 확인한 뒤 확정", 10, WHITE, True, valign=MSO_ANCHOR.TOP)
txt(s, 8.58, 6.72, 4.0, 0.24, "과제 분해  →  업무량 비교  →  공동 진행판", 8, "D3DED7")


# 02 Problem and core idea
s = content(2, "PROBLEM", "팀플의 부담 차이와 누락 작업을, 초기에 함께 보이게", "과제 공지에서 실행 가능한 작업 목록과 균형 있는 담당 초안까지 이어집니다.")
txt(s, 0.83, 2.02, 4.5, 1.45, "역할별 업무량이 달라지고,\n마감 직전에 일이 몰릴 수 있습니다.", 24, INK, True, valign=MSO_ANCHOR.TOP)
txt(s, 0.85, 3.72, 4.25, 0.94, "팀원마다 가용 시간이 다른데도, 과제 안내를 읽고 일을 쪼개고 담당자를 정하는 일은 보통 수작업으로 이뤄집니다.", 11.5, MUTED, valign=MSO_ANCHOR.TOP)
rule(s, 0.85, 5.13, 4.97, 5.13, LINE, 0.9)
small_tag(s, 0.85, 5.38, "핵심 아이디어", 1.28)
txt(s, 0.85, 5.86, 4.22, 0.6, "안내문을 작업으로 나누고, 팀이 함께 분담안을 합의한다.", 13, GREEN, True, valign=MSO_ANCHOR.TOP)
txt(s, 0.85, 6.58, 4.2, 0.24, "공공데이터 미사용  ·  생성형 AI API 활용", 8.2, MUTED)

txt(s, 6.1, 2.04, 5.8, 0.3, "현재 흐름", 9, MUTED, True)
flow = [("과제 공지", "요구사항 읽기"), ("업무 나누기", "수작업으로 정리"),
        ("담당 정하기", "시간·선호 반영"), ("진행 확인", "누락·지연 추적")]
for i, (head, sub) in enumerate(flow):
    yy = 2.6 + i * 0.83
    rect(s, 6.08, yy, 5.65, 0.63, WHITE, line_color=LINE)
    txt(s, 6.3, yy + 0.1, 1.55, 0.32, head, 10, INK, True)
    txt(s, 8.15, yy + 0.1, 3.3, 0.32, sub, 9, MUTED)
    if i < 3:
        rule(s, 6.37, yy + 0.63, 6.37, yy + 0.81, SAGE, 1.2)
rect(s, 6.08, 6.09, 5.65, 0.45, PALE_AMBER)
txt(s, 6.28, 6.15, 5.22, 0.3, "TeamBalance: 분담 제안과 진행 기록을 한 흐름으로", 9, AMBER, True)


# 03 Benchmarking and difference
s = content(3, "BENCHMARK", "기존 도구에서 배운 점과, 좁혀 잡은 범위", "기획서에 적은 공식 공개 자료를 기준으로 비교했습니다. 직접 로그인 체험 여부도 구분했습니다.")
cols = [0.78, 3.16, 7.9, 12.52]
for x1, x2 in zip(cols[:-1], cols[1:]):
    rule(s, x1, 2.19, x2, 2.19, GREEN, 1.1)
txt(s, 0.83, 1.94, 2.1, 0.23, "서비스", 8.2, GREEN, True)
txt(s, 3.2, 1.94, 4.4, 0.23, "참고한 강점", 8.2, GREEN, True)
txt(s, 7.94, 1.94, 4.25, 0.23, "TeamBalance의 적용·차이", 8.2, GREEN, True)

rows = [
    ("Collabex", "과제 분배와 진행 중 재배정 제안, 활동 기록과 교수 관리까지 연결.",
     "핵심 흐름은 참고하되, 국내 대학의 2–6명 팀이 빠르게 시작하는 범위로 줄임.",
     "collabex.co  ·  기획서 공개 소개 기준 / 직접 로그인 체험 전"),
    ("ClickUp\nWorkload", "예상 시간과 개인 수용량을 비교해 업무량을 표시하고 조정.",
     "가용 시간 대비 부담률을 분담 검토에 사용하고, 과제 입력 단계를 간소화.",
     "ClickUp Help  ·  Workload view  ·  공식 도움말 확인"),
    ("TeamBalance", "한국어 과제 공지 → 작업 분해 → 분담안 검토 → 팀 진행판.",
     "AI 배정 그 자체보다, 가용 시간 비교·수정·팀 합의를 중심에 둠.",
     "국내 최초 등의 검증되지 않은 주장은 사용하지 않음"),
]
for i, (name, learned, diff, source) in enumerate(rows):
    yy = 2.33 + i * 1.23
    bg = WHITE if i % 2 == 0 else "F0F3EF"
    rect(s, 0.78, yy, 11.74, 1.08, bg)
    txt(s, 0.96, yy + 0.14, 1.92, 0.46, name, 11.5, GREEN if i != 1 else AMBER, True, valign=MSO_ANCHOR.TOP)
    txt(s, 3.18, yy + 0.13, 4.36, 0.58, learned, 9.3, INK, valign=MSO_ANCHOR.TOP)
    txt(s, 7.93, yy + 0.13, 4.31, 0.58, diff, 9.3, INK, valign=MSO_ANCHOR.TOP)
    source_url = "https://collabex.co/" if i == 0 else ("https://help.clickup.com/hc/en-us/articles/6310449699735-Use-Workload-view" if i == 1 else None)
    txt(s, 0.97, yy + 0.76, 11.26, 0.2, source, 7.3, MUTED, italic=True, link=source_url)
rect(s, 0.79, 6.18, 11.72, 0.38, PALE_GREEN)
txt(s, 0.98, 6.23, 11.3, 0.26, "배울 것은 분명히 인용하고, 기능 범위와 표현은 우리 사용자에게 맞게 다시 설계합니다.", 9, GREEN, True)


# 04 Target user and scenario
s = content(4, "USER", "20대 대학생, 2–6명 팀이 계획은 PC에서, 업무 확인은 모바일에서", "과제 공지 직후부터 제출 전까지 반복해서 쓰는 작은 작업실을 목표로 합니다.")
rect(s, 0.82, 2.16, 3.05, 3.98, GREEN)
txt(s, 1.12, 2.52, 2.4, 0.25, "TARGET USER", 8.5, "D6E2DB", True)
txt(s, 1.12, 3.06, 2.35, 1.03, "대학생\n2–6명 팀플", 23, WHITE, True, valign=MSO_ANCHOR.TOP)
rule(s, 1.12, 4.31, 3.52, 4.31, "688279", 0.8)
txt(s, 1.13, 4.56, 2.35, 0.74, "PC에서 분담안을 정리하고\n모바일에서 내 업무를 확인", 10, "E0E8E2", valign=MSO_ANCHOR.TOP)
small_tag(s, 1.12, 5.62, "핵심 사용자", 1.08, fill="E4EBE6", fg=GREEN)

txt(s, 4.5, 2.25, 7.25, 0.31, "사용 시나리오  /  팀장과 팀원의 실제 순서", 9, MUTED, True)
scenario = [
    ("01", "팀장 팀방 생성", "과제 안내와 마감일 입력"),
    ("02", "팀원 초대", "링크 또는 코드로 참여"),
    ("03", "조건 등록", "선호 역할·가용 시간 입력"),
    ("04", "AI 초안 검토", "예상 시간·담당자 수정"),
    ("05", "확정 후 진행", "팀원별 업무 상태 갱신"),
]
for i, (num, title, detail) in enumerate(scenario):
    yy = 2.8 + i * 0.67
    rect(s, 4.5, yy, 7.55, 0.53, WHITE, line_color=LINE)
    txt(s, 4.7, yy + 0.1, 0.46, 0.27, num, 8, AMBER, True)
    txt(s, 5.3, yy + 0.09, 2.4, 0.29, title, 10, INK, True)
    txt(s, 8.0, yy + 0.09, 3.72, 0.29, detail, 8.8, MUTED)
txt(s, 4.54, 6.28, 7.45, 0.34, "수업방에서는 교수가 팀 구성을 지원하고 전체 진행을 확인할 수 있습니다.", 9, GREEN, True)


# 05 AI input/output and prompt draft
s = content(5, "GENERATIVE AI", "AI는 과제를 작업으로 나누고, 가용 시간에 맞춘 초안을 제안", "Gemini API의 구조화된 응답을 표와 부담률로 보여주고, 최종 결정은 팀이 합니다.")
txt(s, 0.83, 2.08, 3.28, 0.29, "INPUT  ·  팀과 과제", 9, GREEN, True)
for i, item in enumerate(["과제 요구사항 · 마감일", "팀원 내부 ID · 선호 역할", "팀원별 가용 시간", "기존 업무 상태"]):
    yy = 2.55 + i * 0.5
    rule(s, 0.84, yy + 0.39, 4.0, yy + 0.39, LINE, 0.7)
    txt(s, 0.93, yy, 2.95, 0.32, item, 10, INK)

rect(s, 4.5, 2.42, 1.55, 2.34, GREEN)
txt(s, 4.72, 2.78, 1.11, 0.38, "Gemini", 16, WHITE, True, PP_ALIGN.CENTER)
rule(s, 4.84, 3.35, 5.71, 3.35, "688279", 0.8)
txt(s, 4.7, 3.57, 1.17, 0.75, "분해\n추정\n배정", 11, "E5ECE7", True, PP_ALIGN.CENTER, MSO_ANCHOR.TOP)
txt(s, 4.07, 3.33, 0.37, 0.38, "→", 18, AMBER, True, PP_ALIGN.CENTER)
txt(s, 6.11, 3.33, 0.37, 0.38, "→", 18, AMBER, True, PP_ALIGN.CENTER)

txt(s, 6.62, 2.08, 5.35, 0.29, "OUTPUT  ·  검토 가능한 JSON", 9, GREEN, True)
rect(s, 6.6, 2.42, 5.5, 2.34, WHITE, line_color=LINE)
json_rows = [("title", "작업명"), ("details", "업무 설명"), ("hours", "예상 시간"),
             ("assignee", "내부 담당자 ID"), ("reason", "배정 근거")]
for i, (key, label_text) in enumerate(json_rows):
    yy = 2.65 + i * 0.35
    txt(s, 6.84, yy, 2.36, 0.23, key, 8.3, GREEN, True, font="Consolas")
    txt(s, 9.58, yy, 2.14, 0.23, label_text, 8.3, MUTED)
    if i < 4:
        rule(s, 6.85, yy + 0.3, 11.82, yy + 0.3, LINE, 0.55)
rect(s, 0.83, 5.12, 11.28, 1.16, PALE_AMBER)
txt(s, 1.08, 5.32, 1.7, 0.27, "PROMPT DRAFT", 8.3, AMBER, True)
txt(s, 2.85, 5.27, 8.8, 0.74,
    "“요구사항을 실행 가능한 작업으로 나누고 예상 시간과 선행 작업을 JSON으로 반환하세요.\n팀원 가용 시간·선호 역할에 맞게 배정하고, 조건이 부족하면 추정 또는 부족 시간을 표시하세요.”",
    10, INK, valign=MSO_ANCHOR.TOP)
txt(s, 0.85, 6.48, 11.1, 0.27, "현재 응답은 작업명·설명·예상 시간·담당자·근거를 반환하며, 마감일은 팀방 설정을 따릅니다.", 8.7, MUTED)


# 06 Reliability, cost, privacy boundary
s = content(6, "AI OPERATIONS", "AI 결과 검증과 무료 한도 대응을 설계합니다", "앱 자체의 20회/일 제한과 Gemini 무료 할당량은 별개입니다. 제공사 한도에 먼저 도달하면 두 번의 요청만으로도 오류가 날 수 있습니다.")
columns = [
    (0.82, "현재 응답 검증", ["Gemini 구조화 JSON 응답", "팀원 내부 ID를 계정에 연결", "미배정 팀원이 있으면 거부", "최대 12명·최대 12개 업무"]),
    (4.75, "현재 앱 제한", ["한 팀방 최대 20회/하루", "요청 간 최소 20초 대기", "응답 시간 20초 제한", "출력 최대 2,048 토큰"]),
    (8.68, "다음 개선안", ["과제 안내문 최대 길이 제한", "동일 입력 결과 재사용", "사용량·남은 요청 안내", "한도 초과 때 수동 배정 안내"]),
]
for x, title, items in columns:
    txt(s, x, 2.34, 3.37, 0.42, title, 15, GREEN, True)
    rule(s, x, 2.87, x + 3.45, 2.87, GREEN, 1.1)
    for i, item in enumerate(items):
        yy = 3.13 + i * 0.63
        txt(s, x, yy, 3.45, 0.45, item, 9.5, INK, valign=MSO_ANCHOR.TOP)
        rule(s, x, yy + 0.5, x + 3.35, yy + 0.5, LINE, 0.55)
rect(s, 0.83, 5.98, 11.25, 0.59, GREEN)
txt(s, 1.05, 6.09, 10.83, 0.35, "기획서의 절약안은 추가 개선 항목입니다. AI는 팀원의 실력·성실도·성적을 평가하지 않습니다.", 9.4, WHITE, True)


# 07 Original proposal sketch, used as a design source.
s = content(7, "SCREEN DRAFT", "처음 기획한 네 화면을 제품 흐름의 기준으로", "원본 스케치의 순서와 데이터 예시를 발표용 화면으로 이어서 구체화했습니다.")
txt(s, 0.84, 2.08, 5.65, 0.85, "01 프로젝트 생성\n02 팀원 조건 등록\n03 AI 분담안 검토\n04 팀 진행판", 18, GREEN, True, valign=MSO_ANCHOR.TOP)
txt(s, 0.86, 3.42, 5.33, 0.94,
    "첫 화면에서 과제와 마감일을 정하고, 팀원이 선호 업무와 가용 시간을 입력합니다. AI 결과는 팀이 확인한 뒤 진행판으로 넘깁니다.",
    11, MUTED, valign=MSO_ANCHOR.TOP)
rule(s, 0.87, 4.74, 5.9, 4.74, LINE, 0.8)
small_tag(s, 0.87, 4.98, "원본 기획서 반영", 1.6)
txt(s, 0.88, 5.48, 5.26, 0.73, "예시 과제 · 작업별 예상 시간 · 팀원별 부담률 · 할 일/진행 중/완료", 10, INK, True, valign=MSO_ANCHOR.TOP)
rect(s, 7.17, 1.85, 4.98, 5.01, WHITE, line_color=LINE)
s.shapes.add_picture(str(ASSETS / "proposal-sketch.png"), Inches(7.25), Inches(1.92), width=Inches(4.82), height=Inches(4.85))
txt(s, 7.23, 6.8, 4.82, 0.2, "프로젝트4 기획서에 포함된 4화면 스케치", 7.5, MUTED, italic=True, align=PP_ALIGN.CENTER)


# 08 Wireframe refinement: project creation + member conditions.
s = content(8, "SCREEN 01–02", "01 프로젝트 생성  →  02 팀원 조건 등록", "기획서의 입력 예시를 그대로 살리고, 입력 순서를 단순하게 재구성했습니다.")
x, y, w, h = screen_frame(s, 0.73, 1.94, 5.9, 4.75, "01", "프로젝트 생성")
txt(s, x, y, w, 0.36, "새 팀플 만들기", 14, INK, True)
field(s, x, y + 0.49, w, "프로젝트 이름", "인공지능 활용 사례 조사", 0.4)
txt(s, x, y + 1.25, w, 0.19, "과제 안내문", 7.6, MUTED, True)
rect(s, x, y + 1.48, w, 1.06, WHITE, line_color=LINE)
txt(s, x + 0.12, y + 1.56, w - 0.24, 0.85, "4인 1조, 사례 조사 및 보고서 작성\nPPT 제작 후 10분 발표", 8.2, INK, valign=MSO_ANCHOR.TOP)
field(s, x, y + 2.69, 2.25, "제출일", "12월 18일", 0.4)
txt(s, x + 2.48, y + 2.78, 2.8, 0.28, "팀 참여 링크는 생성 후 공유", 7.8, MUTED)
rect(s, x, y + 3.43, 1.72, 0.43, GREEN)
txt(s, x + 0.09, y + 3.49, 1.54, 0.29, "팀방 만들기 →", 8.3, WHITE, True, PP_ALIGN.CENTER)

x, y, w, h = screen_frame(s, 6.83, 1.94, 5.78, 4.75, "02", "팀원 조건 등록")
txt(s, x, y, w, 0.34, "팀원 4명 · 조건 입력", 13, INK, True)
txt(s, x, y + 0.39, w, 0.23, "초대 링크 복사     참여 4/4", 7.7, MUTED)
table_x, table_y = x, y + 0.75
widths = [0.64, 2.53, 1.72]
headers = ["ID", "선호 업무", "가용 시간"]
xx = table_x
for ww, header_text in zip(widths, headers):
    rect(s, xx, table_y, ww, 0.34, PALE_GREEN)
    txt(s, xx + 0.05, table_y + 0.04, ww - 0.1, 0.24, header_text, 7.5, GREEN, True)
    xx += ww
member_rows = [("A", "자료 조사", "4시간"), ("B", "보고서", "5시간"), ("C", "디자인", "5시간"), ("D", "발표", "4시간")]
for i, row in enumerate(member_rows):
    xx = table_x
    yy = table_y + 0.34 + i * 0.49
    for ww, value in zip(widths, row):
        rect(s, xx, yy, ww, 0.49, WHITE, line_color=LINE, line_width=0.45)
        txt(s, xx + 0.08, yy + 0.09, ww - 0.16, 0.28, value, 8, INK, value == row[0])
        xx += ww
rect(s, table_x, table_y + 2.52, 1.85, 0.43, GREEN)
txt(s, table_x + 0.09, table_y + 2.59, 1.66, 0.28, "AI 분담안 생성", 8.3, WHITE, True, PP_ALIGN.CENTER)
txt(s, table_x + 2.06, table_y + 2.59, 2.5, 0.28, "입력 후 언제든 수정", 7.5, MUTED)


# 09 Wireframe refinement: AI draft + Kanban board.
s = content(9, "SCREEN 03–04", "03 분담안을 검토하고  →  04 팀 진행판에서 실행", "AI 시간 추정과 담당자를 비교한 다음, 팀원이 상태를 갱신합니다.")
x, y, w, h = screen_frame(s, 0.73, 1.94, 6.12, 4.75, "03", "분담안 검토")
txt(s, x, y, w, 0.29, "AI 예상 시간 · 팀원 합의 후 확정", 8.2, MUTED)
cols = [1.77, 0.76, 0.89]
heads = ["업무", "담당", "예상 시간"]
tx = x
for ww, val in zip(cols, heads):
    rect(s, tx, y + 0.42, ww, 0.32, PALE_GREEN)
    txt(s, tx + 0.06, y + 0.46, ww - 0.12, 0.23, val, 7.3, GREEN, True)
    tx += ww
tasks = [("자료 조사", "A", "3시간"), ("보고서", "B", "3.5시간"),
         ("PPT 제작", "C", "3.5시간"), ("발표 준비", "D", "3시간")]
for i, row in enumerate(tasks):
    tx = x
    yy = y + 0.74 + i * 0.4
    for ww, val in zip(cols, row):
        rect(s, tx, yy, ww, 0.4, WHITE, line_color=LINE, line_width=0.45)
        txt(s, tx + 0.07, yy + 0.08, ww - 0.14, 0.23, val, 7.6, INK, val == row[1])
        tx += ww
txt(s, x, y + 2.46, w, 0.24, "가용 시간 대비 부담률", 8.1, INK, True)
loads = [("A", 75), ("B", 70), ("C", 70), ("D", 75)]
for i, (member, pct) in enumerate(loads):
    yy = y + 2.78 + i * 0.29
    txt(s, x, yy, 0.28, 0.2, member, 7.3, MUTED, True)
    bar(s, x + 0.43, yy + 0.05, 2.82, pct, GREEN, 0.1)
    txt(s, x + 3.36, yy - 0.01, 0.51, 0.21, f"{pct}%", 7.3, GREEN, True, PP_ALIGN.RIGHT)
rect(s, x + 3.98, y + 2.82, 1.22, 0.44, GREEN)
txt(s, x + 4.06, y + 2.89, 1.06, 0.28, "분담 확정", 7.8, WHITE, True, PP_ALIGN.CENTER)

x, y, w, h = screen_frame(s, 7.04, 1.94, 5.57, 4.75, "04", "팀 진행판")
txt(s, x, y, w, 0.3, "인공지능 활용 사례 조사", 11.5, INK, True)
txt(s, x, y + 0.36, w, 0.23, "마감 12/18    ·    완료 1/4 (25%)", 7.5, MUTED)
bar(s, x, y + 0.68, w, 25, GREEN, 0.12)
kanban = [
    ("할 일", [("PPT 제작", "C · 12/12"), ("발표 준비", "D · 12/14")]),
    ("진행 중", [("보고서", "B · 12/10")]),
    ("완료", [("자료 조사", "A · 12/08")]),
]
gap = 0.12
cw = (w - 2 * gap) / 3
for i, (colname, cards) in enumerate(kanban):
    cx = x + i * (cw + gap)
    rect(s, cx, y + 0.97, cw, 2.44, "F4F6F3", line_color=LINE, line_width=0.55)
    rect(s, cx, y + 0.97, cw, 0.37, PALE_GREEN if i != 2 else "E4EBE6")
    txt(s, cx + 0.08, y + 1.03, cw - 0.16, 0.23, colname, 7.3, GREEN, True)
    for j, (taskname, meta) in enumerate(cards):
        ky = y + 1.48 + j * 0.82
        rect(s, cx + 0.08, ky, cw - 0.16, 0.69, WHITE, line_color=LINE, line_width=0.5)
        txt(s, cx + 0.14, ky + 0.08, cw - 0.28, 0.23, taskname, 7.4, INK, True)
        txt(s, cx + 0.14, ky + 0.38, cw - 0.28, 0.18, meta, 6.4, MUTED)
txt(s, x, y + 3.51, w, 0.19, "상태를 바꾸면 팀 진행률에 반영", 7.3, MUTED)


# 10 Design guide / visual language
s = content(10, "DESIGN SYSTEM", "차분한 학습 협업 도구답게, 정보 위계를 먼저", "기획서의 색·글꼴·간격을 기준으로 화면을 일관되게 설계합니다.")
txt(s, 0.85, 2.06, 4.5, 0.3, "DESIGN TOKENS", 8.5, GREEN, True)
swatches = [(GREEN, "주색  #244B42"), (BG, "배경  #F7F8F5"),
            (AMBER, "강조  #B45309"), (INK, "본문  #202924")]
for i, (color, caption) in enumerate(swatches):
    yy = 2.54 + i * 0.66
    rect(s, 0.86, yy, 0.65, 0.41, color, line_color=LINE if color == BG else None)
    txt(s, 1.72, yy + 0.04, 2.9, 0.28, caption, 9.5, INK, True)
rule(s, 0.86, 5.42, 5.04, 5.42, LINE, 0.8)
txt(s, 0.87, 5.62, 4.5, 0.6, "Pretendard  ·  14–16px 본문\n24px 제목  ·  8px 간격  ·  6px 모서리", 9.3, MUTED, valign=MSO_ANCHOR.TOP)

txt(s, 6.12, 2.06, 5.65, 0.3, "SCREEN PRINCIPLES", 8.5, GREEN, True)
principles = [
    ("01", "표와 진행판 중심", "정보를 모으되, 모든 구역을 같은 카드로 만들지 않음"),
    ("02", "짧고 구체적인 문구", "“분담안을 검토하세요”처럼 행동을 직접 안내"),
    ("03", "추정값을 명확하게", "AI 예상 시간임을 표시하고 담당자가 수정 가능"),
    ("04", "색만으로 상태 구분 금지", "상태 이름과 진행 정보를 함께 표시"),
]
for i, (n, title, desc) in enumerate(principles):
    yy = 2.53 + i * 0.87
    txt(s, 6.15, yy, 0.44, 0.29, n, 8, AMBER, True)
    txt(s, 6.75, yy, 2.5, 0.29, title, 10.5, INK, True)
    txt(s, 6.75, yy + 0.34, 5.15, 0.33, desc, 8.6, MUTED)
    rule(s, 6.14, yy + 0.72, 12.03, yy + 0.72, LINE, 0.55)
txt(s, 6.15, 6.22, 5.85, 0.39, "레퍼런스: Trello의 칸반 상태 구분 · Linear의 정보 위계\n화면·로고는 복제하지 않고 재해석, 글꼴·아이콘 라이선스 표기 점검", 7.3, MUTED, valign=MSO_ANCHOR.TOP)


# 11 MVP scope
s = content(11, "MVP SCOPE", "핵심 세 기능을 먼저 완성하고, 자동화는 단계적으로", "기획서 초안의 MVP와 제외 범위를 구분해 발표합니다.")
txt(s, 0.85, 2.12, 5.3, 0.31, "MVP  ·  우선 구현", 9, GREEN, True)
mvp = [
    ("01", "팀방 생성·참여", "초대 링크·코드, 팀원 조건 입력"),
    ("02", "AI 분석·분담안", "작업 목록·예상 시간·부담률 비교"),
    ("03", "공동 진행판", "담당자 필터·마감·상태·진행률"),
]
for i, (num, head, desc) in enumerate(mvp):
    yy = 2.58 + i * 0.95
    rect(s, 0.84, yy, 5.46, 0.77, WHITE, line_color=LINE)
    txt(s, 1.04, yy + 0.17, 0.44, 0.33, num, 9, AMBER, True)
    txt(s, 1.63, yy + 0.11, 3.95, 0.27, head, 11, INK, True)
    txt(s, 1.63, yy + 0.42, 4.25, 0.22, desc, 8.4, MUTED)

txt(s, 7.02, 2.12, 5.15, 0.31, "LATER  ·  후순위", 9, AMBER, True)
for i, (head, desc) in enumerate([
    ("미완료 업무 재배정 제안", "부족 시간과 팀 상황을 다시 검토"),
    ("변경 이력", "담당·예상 시간 수정 기록"),
    ("종료 시 수행 요약", "팀의 결과를 정리"),
]):
    yy = 2.59 + i * 0.86
    txt(s, 7.04, yy, 5.1, 0.28, head, 11, INK, True)
    txt(s, 7.04, yy + 0.34, 5.1, 0.27, desc, 8.5, MUTED)
    rule(s, 7.04, yy + 0.68, 12.06, yy + 0.68, LINE, 0.55)
rect(s, 0.84, 5.86, 11.3, 0.61, PALE_AMBER)
txt(s, 1.07, 5.99, 10.83, 0.31, "범위에서 제외: 보고서 자동 생성 · 교수용 평가 기능. 팀이 결과를 검토하고 제출하는 데 집중합니다.", 9.3, AMBER, True)


# 12 Technical plan versus current implementation
s = content(12, "TECH STACK", "기획안에서 구현으로 오며 기술 구성이 바뀌었습니다", "발표에서는 최초 계획과 현재 서비스 구성을 구분해 설명합니다.")
txt(s, 0.87, 2.12, 5.3, 0.32, "기획서 초안", 15, MUTED, True)
rule(s, 0.87, 2.58, 5.98, 2.58, LINE, 1)
for i, (name, desc) in enumerate([
    ("React + Vite + TypeScript", "사용자 화면"),
    ("Vercel Functions", "Gemini API·권한 검증"),
    ("Supabase", "인증 · PostgreSQL · RLS"),
]):
    yy = 2.91 + i * 0.77
    txt(s, 0.91, yy, 3.33, 0.3, name, 10, INK, True)
    txt(s, 0.91, yy + 0.34, 4.55, 0.28, desc, 8.8, MUTED)

txt(s, 6.54, 2.12, 5.5, 0.32, "현재 구현", 15, GREEN, True)
rule(s, 6.54, 2.58, 12.27, 2.58, GREEN, 1)
for i, (name, desc) in enumerate([
    ("React + Vite + TypeScript", "Vercel에 프론트엔드 배포"),
    ("Firebase Auth + Firestore", "로그인·계정·팀 데이터"),
    ("Cloudflare Worker + Gemini", "팀 요청 검증·AI 호출 중계"),
]):
    yy = 2.91 + i * 0.77
    txt(s, 6.58, yy, 3.55, 0.3, name, 10, GREEN, True)
    txt(s, 6.58, yy + 0.34, 4.75, 0.28, desc, 8.8, MUTED)

rect(s, 0.88, 5.54, 11.34, 0.86, GREEN)
txt(s, 1.13, 5.68, 10.8, 0.26, "중요한 보안 원칙은 유지", 9, "E1E9E3", True)
txt(s, 1.13, 5.99, 10.7, 0.29, "Gemini 키는 브라우저에 넣지 않고 Worker의 서버 환경변수에 저장합니다.", 10, WHITE, True)


# 13 Privacy, risks, and success criteria
s = content(13, "VALIDATION", "개인정보와 AI 오류를 설명하고, 성공 기준으로 검증", "기획서의 사용자 테스트와 안정성 기준은 실제 통과 결과가 아니라 검증 계획으로 표시합니다.")
txt(s, 0.85, 2.08, 3.52, 0.29, "개인정보 경계", 11, GREEN, True)
rule(s, 0.85, 2.49, 4.1, 2.49, GREEN, 1)
txt(s, 0.88, 2.72, 3.26, 1.14,
    "현재 계정에는 학교·실명·학번/교번·이메일이 필요합니다.\nGemini 요청에는 이름·이메일 대신 내부 ID를 사용합니다.",
    9.3, INK, valign=MSO_ANCHOR.TOP)
txt(s, 0.88, 4.15, 3.25, 0.77,
    "AI 요청에는 이름·이메일을 보내지 않고 내부 ID를 씁니다. 공개 전에는 보관 기간·탈퇴·삭제 안내를 분명히 합니다.",
    8.7, MUTED, valign=MSO_ANCHOR.TOP)

txt(s, 4.76, 2.08, 3.45, 0.29, "실패 대응", 11, GREEN, True)
rule(s, 4.76, 2.49, 8.22, 2.49, GREEN, 1)
for i, line_text in enumerate(["AI 호출 실패 → 수동 등록·배정", "중복·누락 → JSON 검사 후 재시도", "불균형 → 예상값 수정·팀 합의"]):
    yy = 2.75 + i * 0.59
    txt(s, 4.79, yy, 3.23, 0.38, line_text, 9.2, INK, valign=MSO_ANCHOR.TOP)

txt(s, 8.83, 2.08, 3.4, 0.29, "검증 기준", 11, GREEN, True)
rule(s, 8.83, 2.49, 12.29, 2.49, GREEN, 1)
for i, line_text in enumerate(["3명 테스트 · 2명 이상 3분 내 분담 완료", "작업 5건에서 누락·중복 배정 없음", "다른 팀방 접근 차단 · AI 실패 시 대체"]):
    yy = 2.75 + i * 0.59
    txt(s, 8.85, yy, 3.36, 0.42, line_text, 8.8, INK, valign=MSO_ANCHOR.TOP)

rect(s, 0.87, 5.35, 11.38, 1.06, PALE_GREEN)
txt(s, 1.1, 5.52, 1.5, 0.28, "계획 일정", 9, GREEN, True)
timeline = [("11/27", "기획·벤치마킹"), ("12/04", "방·AI 구현"), ("12/11", "진행판·검증"), ("12/18", "공개 시연")]
for i, (date, task) in enumerate(timeline):
    xx = 2.48 + i * 2.38
    dot(s, xx, 5.62, 0.14, AMBER if i == 3 else GREEN)
    if i < 3:
        rule(s, xx + 0.16, 5.69, xx + 2.23, 5.69, SAGE, 1)
    txt(s, xx - 0.05, 5.84, 0.95, 0.2, date, 7.8, GREEN, True)
    txt(s, xx - 0.05, 6.09, 1.9, 0.21, task, 7.5, MUTED)
txt(s, 0.9, 6.63, 11.0, 0.21, "※ 일정 및 성공 기준은 기획서 초안이며, 실제 테스트 결과는 별도로 기록합니다.", 7.5, MUTED, italic=True)


# 14 Closing and demo link
s = prs.slides.add_slide(blank)
s.background.fill.solid()
s.background.fill.fore_color.rgb = rgb(GREEN)
rect(s, 8.22, 0, 5.113, 7.5, BG)
txt(s, 0.84, 0.62, 3.8, 0.28, "TEAM BALANCE   /   PROJECT 4", 8.5, "D7E3DC", True)
txt(s, 0.81, 1.52, 6.8, 0.42, "한 팀의 과제를", 20, WHITE, True)
txt(s, 0.81, 2.03, 6.9, 1.25, "함께 나눌 수 있는\n작업으로 바꾸다", 30, WHITE, True, valign=MSO_ANCHOR.TOP)
rule(s, 0.85, 3.7, 6.91, 3.7, "688279", 0.8)
txt(s, 0.87, 4.0, 6.4, 0.67, "AI가 제안하고, 팀이 검토하고,\n모두가 진행을 이어갑니다.", 14, "E2EAE4", valign=MSO_ANCHOR.TOP)
txt(s, 0.89, 5.47, 1.45, 0.23, "서비스 시연", 8, "D2DFD7", True)
demo_box = txt(s, 0.87, 5.83, 6.82, 0.43, DEMO_URL, 12.5, WHITE, True, link=DEMO_URL)
rule(s, 0.87, 6.34, 7.48, 6.34, "688279", 0.8)
txt(s, 0.88, 6.59, 5.5, 0.28, "질문 감사합니다", 10, "D2DFD7")

txt(s, 8.75, 0.78, 3.8, 0.34, "TEAM FLOW", 8.5, GREEN, True)
txt(s, 8.75, 1.31, 3.84, 0.67, "공지에서\n진행판까지", 22, INK, True, valign=MSO_ANCHOR.TOP)
closing_steps = [("01", "과제 생성"), ("02", "팀원 조건"), ("03", "AI 분담 검토"), ("04", "공동 진행판")]
for i, (num, name) in enumerate(closing_steps):
    yy = 2.63 + i * 0.78
    txt(s, 8.78, yy, 0.49, 0.26, num, 8, AMBER, True)
    txt(s, 9.48, yy - 0.03, 2.82, 0.31, name, 11, GREEN, True)
    rule(s, 9.48, yy + 0.43, 12.38, yy + 0.43, LINE, 0.55)
rect(s, 8.75, 6.08, 3.82, 0.64, PALE_AMBER)
txt(s, 8.95, 6.21, 3.42, 0.33, "작은 팀의 일부터 덜 복잡하게", 9, AMBER, True)


prs.core_properties.title = "TeamBalance 프로젝트 발표"
prs.core_properties.subject = "프로젝트 4 기획서 초안 기반 발표 자료"
prs.core_properties.author = "김수종"
prs.core_properties.keywords = "TeamBalance, 프로젝트4, Gemini API, 팀 업무 분담"
prs.save(OUT)
print(f"Saved presentation with {len(prs.slides)} slides.")
