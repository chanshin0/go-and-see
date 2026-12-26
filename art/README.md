# 그림의 원본

화면의 그림은 모두 여기 있는 코드로 짓고 Blender로 뽑는다. 남의 모형이나 사진은 쓰지 않는다. 뽑아서 줄인 것이 `src/art/`이고, 사이트를 지을 때는 그것만 쓴다(Blender가 없어도 짓는다).

| 파일 | 무엇 |
|---|---|
| `paper/pages.mjs` | 수첩과 종이에 적힌 글을 그림으로 뽑는다. 빈 줄 판(`left0`, `right0`)과 붉은 글씨 판(`left1`, `right1`) |
| `kit.py` | 재질, 덩어리, 빛, 카메라, 뽑기 |
| `table.py` | 식탁 장면(`room`), 오려 낸 물건(`still`), 때마다의 빛(`TIMES`), 구도(`CAM`, `FRAME`) |
| `pack.py` | 화면에 쓸 크기로 줄이고, 붉은 글씨만 따로 오리고, 공유 그림의 바탕을 만든다 |

```sh
node art/paper/pages.mjs
blender -b --factory-startup -P art/table.py -- <폴더> 120 phone-night,phone-night-w,wide-night,wide-night-w,phone-morning-w,wide-morning-w,phone-dusk-w,wide-dusk-w
blender -b --factory-startup -P art/table.py -- <폴더> 120 still-call,still-visit,still-after,still-sum,still-pick,still-stack,still-off,still-offline,still-empty,still-pair,still-tea
uv run --with pillow --with numpy python art/pack.py <폴더>
```

시험은 표본 24, 배율 .5로 본다: `-- <폴더> 24 phone-night-w .5`

## 다른 카메라로 쓰기

장면, 빛, 카메라, 글이 나뉘어 있어 밖에서 바꿔 부를 수 있다.

```python
import sys; sys.path.insert(0, 'art'); from table import *
room('morning', left='left1', right='/어디/내글.png', window_x=-3.4)   # 때, 두 쪽의 글, 창의 자리
c = view((1.5, -9.4, 5.7), (0, 0, 1.2), lens=70, blur=2)                 # 자리, 보는 곳, 렌즈, 조리개
shoot('/어디/a.png', 1920, 1080, 64)
bpy.ops.wm.save_as_mainfile(filepath='/어디/table.blend')                # 장면을 파일로 남길 때
```

- 수첩의 붉은 글씨만 바꾸기: `node art/paper/pages.mjs '{"voice":"눈을 맞췄다","smell":"","as":"2"}'` 뒤에 `room('night', 'left2', 'right2')`.
- 빛을 새로 놓기: `room('night', lights=lambda: (pool(...), area(...)))`, 또는 `TIMES`에 때를 하나 더한다.
- 길이의 단위는 10cm이고 식탁 면이 z=0이다. 수첩의 가운데는 (0.25, -0.35), 등불은 (1.98, 2.0), 카메라 쪽이 -y다.
