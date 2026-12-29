/* 자료 입력: 여러 명을 한꺼번에 넣고 고치는 일을 한곳에 모은다 */
(() => {
  const LTC = window.LTC, { app, bar, start, render, link } = LTC.ui;
  const item = (href, title, text) => `<li><a class="en-item" href="${href}"><strong>${title}</strong><span>${text}</span></a></li>`;
  start(() => {
    app.innerHTML = `${bar('자료 입력', '')}
      <p class="lead">여러 명의 자료를 한꺼번에 넣거나 고칠 때 씁니다. 한 사람씩 고칠 때는 수급자 관리·직원 관리에서 그 사람을 고르세요.</p>
      <div class="en-grid">
        <section class="dcard en-card"><h3>수급자</h3><ul>
          ${item(link('clients') + '?many=1', '여러 명 추가', '엑셀 표를 붙여 넣거나 파일을 올려 수급자를 한꺼번에 등록합니다.')}
          ${item(link('clients') + '?view=table', '표로 고치기', '등급과 본인부담 구분을 표에서 한꺼번에 고칩니다.')}
          ${item(link('notes'), '기록 파일 올리기', '상담일지·업무수행일지·기초평가 기록을 양식 파일로 한꺼번에 넣습니다.')}
        </ul></section>
        <section class="dcard en-card"><h3>직원</h3><ul>
          ${item(link('staff') + '?many=1', '여러 명 추가', '엑셀 표를 붙여 넣거나 파일을 올려 직원을 한꺼번에 등록합니다.')}
          ${item(link('staff') + '?mode=table', '표로 고치기', '여러 직원을 골라 한꺼번에 고칩니다.')}
          ${item(link('snotes'), '수료증·이수증 올리기', '교육 수료증과 보수교육 이수증을 한꺼번에 올려 직원별 기록으로 넣습니다.')}
        </ul></section>
      </div>
      <p class="hint">공단에서 받은 파일은 <a href="${link('nhis')}">공단 자료 올리기</a>, 케어포 자료는 <a href="${link('carefor')}">케어포 자료 옮겨 오기</a>에서 넣습니다.</p>`;
  });
  render();
})();
