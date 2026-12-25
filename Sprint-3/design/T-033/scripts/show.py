"""Print a raw slice of a file: show.py FILE START [LEN]"""
import sys
s = open(sys.argv[1], encoding="utf-8").read()
a = int(sys.argv[2]); n = int(sys.argv[3]) if len(sys.argv) > 3 else 1500
print(s[a:a + n])
