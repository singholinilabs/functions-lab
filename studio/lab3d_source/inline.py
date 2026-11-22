import re,sys
p=sys.argv[1] if len(sys.argv)>1 else "/home/claude/s2/studio/Function Machines Studio.html"; s=open(p).read()
head="/* three.js r187 (MIT licence, Copyright 2010-2026 Three.js Authors) and the 3D lab bench, bundled so the file works offline */\n"
a=s.index(head)+len(head); b=s.index("\n</script>\n<script>",a)  # stop at the next script (SortableJS, then the app)
bundle=open("/home/claude/src/build/lab3d/lab.bundle.js").read(); assert "</script" not in bundle
s=s[:a]+bundle+s[b:]
ca=s.index(".lab-host{"); cb=s.index("@media (max-width:640px){\n header{")  # lab css block sits before? fallback
open(p,'w').write(s); print("inlined",len(bundle))
