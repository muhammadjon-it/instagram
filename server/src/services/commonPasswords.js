// Паролҳои маъмул аз 6 аломат дароз, бо ҳарфи хурд.
export const COMMON_PASSWORDS = new Set(
  `
123456 1234567 12345678 123456789 1234567890 0123456789 987654321 9876543210
111111 000000 222222 333333 444444 555555 666666 777777 888888 999999
11111111 00000000 88888888 112233 121212 123123 123321 654321 131313 101010
123654 147258 147258369 159753 159357 789456 456789 789456123 123123123 102030
1q2w3e 1q2w3e4r 1q2w3e4r5t 1qaz2wsx 1qazxsw2 qazwsx qazwsxedc zaq12wsx q1w2e3r4
qwerty qwerty1 qwerty12 qwerty123 qwertyui qwertyuiop qwe123 qweasd qweasdzxc
qweqwe asdfgh asdfghjkl asdasd zxcvbn zxcvbnm zxczxc azerty 123qwe 123456a
123456q a123456 a12345 abc123 abcd1234 abcdef abcdefg abc12345 aa123456 aaaaaa
password password1 password12 password123 passw0rd p@ssw0rd p@ssword pass123
pass1234 letmein welcome welcome1 admin1 admin123 administrator root123 test123
test1234 testtest guest123 user123 changeme default secret secret1 master
login123 access hello123 hellohello iloveyou iloveyou1 loveme lovely princess
sunshine superman batman spiderman pokemon naruto dragon monkey shadow killer
football baseball basketball soccer hockey liverpool barcelona chelsea arsenal
juventus realmadrid ronaldo messi10 michael jordan jordan23 charlie daniel
jessica ashley jennifer thomas andrew nicole hunter freedom whatever computer
internet samsung google iphone android instagram instagram1 facebook telegram
trustno1 starwars matrix mustang ferrari mercedes flower cookie chocolate
summer winter spring orange purple silver golden diamond forever blessed
zxcvbnm123 asd123 asdf1234 1234qwer qwer1234 1234abcd 12344321 11223344
12341234 123454321 696969 777888 010203 020202 200000 199999
tajikistan tojikiston dushanbe khujand tojik123 marina natasha privet
parol123 qwerty777 lublu123 russia moscow
йцукен йцукенг пароль пароль123 привет любовь точикистон тоҷикистон душанбе
`
    .trim()
    .split(/\s+/),
);
