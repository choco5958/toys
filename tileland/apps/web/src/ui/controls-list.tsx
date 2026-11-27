const CONTROLS: [string, string][] = [
  ['A / D', '왼쪽 / 오른쪽 이동'],
  ['W / Space', '점프 (길게 누르면 높이)'],
  ['마우스 왼쪽', '블록 부수기, 설치, 씨앗 심기'],
  ['1 ~ 4', '퀵슬롯 선택'],
  ['I', '인벤토리 열기 / 닫기'],
  ['Enter', '채팅'],
  ['Esc', '메뉴'],
  ['F3', '디버그 표시'],
];

export function ControlsList() {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-body">
      {CONTROLS.map(([key, description]) => (
        <div key={key} className="contents">
          <dt className="font-pixel text-accent">{key}</dt>
          <dd className="m-0">{description}</dd>
        </div>
      ))}
    </dl>
  );
}
