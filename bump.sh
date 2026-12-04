#!/bin/sh
# 스타일·스크립트를 고친 뒤 실행하면 index.html, admin.html의 ?v= 번호를 하나 올려요.
# (이 번호가 바뀌어야 방문자의 브라우저가 예전 파일을 버리고 새 파일을 받아요)
cd "$(dirname "$0")" || exit 1
cur=$(grep -o 'style.css?v=[0-9]*' index.html | grep -o '[0-9]*$')
new=$((cur + 1))
sed -i.bak -E "s/(style\.css|app\.js|admin\.js)\?v=[0-9]+/\1?v=$new/g" index.html admin.html && rm -f index.html.bak admin.html.bak
echo "?v=$cur -> ?v=$new"
