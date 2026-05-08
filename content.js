(async function() {
    console.log("리딩오션 용천점: 상단 메뉴 무시 하단 다음 버튼 정밀 타겟팅 시작...");

    let allStudents = [];
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    while (true) {
        // 표의 '가로줄(tr)' 데이터 추출
        const rows = document.querySelectorAll('tbody tr');

        if (rows.length === 0) {
            console.error("학생 목록 표를 찾을 수 없습니다.");
            break;
        }

        // 2. 가로줄 안에서 데이터 객체화
        rows.forEach(row => {
            const cells = row.querySelectorAll('td');
            if (cells.length >= 6) {
                const name = cells[1].innerText.trim();
                const id = cells[2].innerText.trim();
                const schoolLevel = cells[3].innerText.trim();
                const readingLevel = cells[5].innerText.trim();

                if (name && id) {
                    const isDuplicate = allStudents.some(student => student.id === id);
                    if (!isDuplicate) {
                        allStudents.push({
                            name: name, id: id, schoolLevel: schoolLevel, readingLevel: readingLevel
                        });
                    }
                }
            }
        });

        console.log(`현재 페이지 완료. 누적 학생 수: ${allStudents.length}명`);

        // 화면에 있는 모든 화살표 아이콘(>)을 다 찾음
        const chevrons = document.querySelectorAll('[class*="i-lucide:chevron-right"]');

        // 상단 메뉴(학사관리 >)를 무시하고, 제일 마지막에 있는 화살표를 선택
        const nextIcon = chevrons[chevrons.length - 1];

        if (!nextIcon) {
            console.log("화살표 아이콘이 없습니다. 종료합니다.");
            break;
        }

        // 아이콘을 감싸는 클릭 가능한 부모(버튼) 찾기
        const nextButton = nextIcon.closest('button') || nextIcon.closest('a') || nextIcon.parentElement;

        // 마지막 페이지 도달 확인하면 종료
        // Tailwind 버튼 특성상 속성이나 클래스로 비활성화를 체크
        if (!nextButton || nextButton.disabled || nextButton.getAttribute('aria-disabled') === 'true' || nextButton.classList.contains('opacity-50')) {
            console.log("마지막 페이지에 도달했습니다. 스크래핑을 성공적으로 종료합니다");
            break;
        }

        // 다음 페이지 버튼 클릭
        nextButton.click();

        // 학원 서버에서 다음 페이지 데이터를 불러올 때까지 1.5초 대기
        await delay(1500);
    }

    // 최종 결과 확인
    console.log(`최종 스크래핑 완료. 총 ${allStudents.length}명의 원생 데이터를 확보했습니다.`);
    console.table(allStudents);
})();