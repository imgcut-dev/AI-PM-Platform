// 태슬 공통 디자인 가이드 v2.0. build-tokens.py 가 만든 파일이니 직접 고치지 않는다
import SwiftUI

enum Tassel {
    static func hex(_ v: UInt) -> Color { Color(red: Double(v >> 16 & 0xff) / 255, green: Double(v >> 8 & 0xff) / 255, blue: Double(v & 0xff) / 255) }
    static let primary = hex(0x171717) // 주요 버튼, 고른 필터, 아이콘 바탕
    static let onPrimary = hex(0xffffff) // 주요 버튼 위 글자
    static let ink = hex(0x171717) // 제목, 중요한 글
    static let body = hex(0x4d4d4d) // 설명, 날짜, 메뉴
    static let canvas = hex(0xfafafa) // 화면 바탕
    static let surface = hex(0xffffff) // 카드, 입력, 보조 버튼
    static let inset = hex(0xf2f2f2) // 타일, 고른 메뉴, 막대 바탕
    static let line = hex(0xebebeb) // 카드·표·버튼의 1px 선
    static let link = hex(0x0761d1) // 링크, 포커스, 완료
    static let linkSoft = hex(0xd3e5ff) // 제안 칩, 내 말풍선
    static let error = hex(0xc50000) // 오류·위험 글자
    static let errorFill = hex(0xee0000) // 넘은 막대, 오류 테두리
    static let errorSoft = hex(0xffe5e5) // 위험 칩 면
    static let warn = hex(0x8a4500) // 주의 글자. 가이드의 #ab570a은 주의 면 위에서 4.6으로 빠듯해 조금 어둡게
    static let warnSoft = hex(0xffefcf) // 주의 칩 면
    static let bar = hex(0x171717) // 업무량·진행·제안안 막대
    static let field = hex(0x8a8a8a) // 입력 테두리. 가이드의 #ebebeb는 대비 1.19라 입력 칸을 알아보기 어려움
    static let placeholder = hex(0x6f6f6f) // 입력 안내 글자. 가이드의 #a1a1a1은 대비 2.58
    static let offBg = hex(0xebebeb) // 비활성 버튼 면
    static let offText = hex(0x5c5c5c) // 비활성 버튼 글자
    static let radiusField: CGFloat = 6, radiusCard: CGFloat = 12
}
