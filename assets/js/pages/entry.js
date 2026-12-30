/* 자료 입력: 여러 명을 한꺼번에 넣고 고치는 일을 한곳에 모은다 */
(() => {
  const LTC = window.LTC, { app, bar, start, render, link } = LTC.ui;
  const item = (href, title, text) => `<li><a class="en-item" href="${href}"><strong>${title}</strong><span>${text}</span></a></li>`;
  const drop = (who, text) => `<li><button type="button" class="en-item" data-up="${who}"><strong>자료 올리기</strong><span>${text}</span></button></li>`;
  start(() => {
    app.innerHTML = `${bar('자료 입력', '')}
      <p class="lead">여러 명의 자료를 한꺼번에 넣거나 고칠 때 씁니다. 한 사람씩 고칠 때는 수급자 관리·직원 관리에서 그 사람을 고르세요.</p>
      <div class="en-grid">
        <section class="dcard en-card"><h3>수급자</h3><ul>
          ${item(link('clients') + '?many=1', '여러 명 추가', '엑셀 표를 붙여 넣거나 파일을 올려 수급자를 한꺼번에 등록합니다.')}
          ${item(link('clients') + '?view=table', '표로 고치기', '등급과 본인부담 구분을 표에서 한꺼번에 고칩니다.')}
          ${drop('client', '인정서·계약서·기초평가·상담일지처럼 수급자 자료를 올리면 이름, 날짜, 항목을 읽어 맞는 곳에 넣고 파일도 저장합니다.')}
        </ul></section>
        <section class="dcard en-card"><h3>직원</h3><ul>
          ${item(link('staff') + '?many=1', '여러 명 추가', '엑셀 표를 붙여 넣거나 파일을 올려 직원을 한꺼번에 등록합니다.')}
          ${item(link('staff') + '?mode=table', '표로 고치기', '여러 직원을 골라 한꺼번에 고칩니다.')}
          ${drop('staff', '수료증·건강검진·범죄경력·근로계약서처럼 직원 자료를 올리면 이름, 날짜, 항목을 읽어 맞는 곳에 넣고 파일도 저장합니다.')}
        </ul></section>
      </div>
      <p class="hint">PDF, 사진, 한글, 워드, 엑셀, 압축파일을 여러 개 한꺼번에 올려도 됩니다. 파일을 ‘자료 올리기’ 칸에 끌어다 놓아도 됩니다. 공단·케어포에서 받은 파일이나 은행 입금내역을 올려도 알아보고 그 화면으로 이어집니다.</p>`;
  });
  render();
})();
