import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:openbyteacademy/src/python_surface_native.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('Android WebView executes real isolated Python and enforces limits', (
    tester,
  ) async {
    final controller = await createPythonController();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            height: 420,
            child: WebViewWidget(controller: controller),
          ),
        ),
      ),
    );
    await tester.runAsync(() async {
      await controller.loadRequest(
        Uri.parse('https://openbyteacademy-python.vercel.app/'),
      );
      Future<String> read(String id) async {
        final raw = await controller.runJavaScriptReturningResult(
          'document.getElementById(${jsonEncode(id)})?.textContent ?? ""',
        );
        if (raw is String) {
          try {
            final parsed = jsonDecode(raw);
            if (parsed is String) return parsed;
          } catch (_) {
            /* Android already decoded it. */
          }
          return raw;
        }
        return raw.toString();
      }

      Future<void> until(
        String id,
        bool Function(String) accept, {
        int seconds = 12,
      }) async {
        final deadline = DateTime.now().add(Duration(seconds: seconds));
        while (DateTime.now().isBefore(deadline)) {
          final text = await read(id);
          if (accept(text)) return;
          await Future<void>.delayed(const Duration(milliseconds: 100));
        }
        fail('Timed out waiting for $id; actual value: ${await read(id)}');
      }

      Future<void> run(String code, {String stdin = ''}) async {
        await controller.runJavaScript(
          'document.getElementById("code").value=${jsonEncode(code)};document.getElementById("stdin").value=${jsonEncode(stdin)};document.getElementById("run").click();',
        );
        await until(
          'status',
          (value) => [
            'Finished',
            'Python error',
            'Execution stopped',
            'Timed out',
          ].contains(value),
        );
      }

      await until('status', (text) => text == 'Ready', seconds: 55);
      final controlsVisible = await controller.runJavaScriptReturningResult(
        "(() => { const r=document.getElementById('run').getBoundingClientRect(); const c=document.getElementById('code').getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight && r.right<=innerWidth && r.bottom<=c.top && document.documentElement.scrollWidth<=innerWidth; })()",
      );
      expect(
        controlsVisible.toString(),
        'true',
        reason:
            'Run must stay above the editor inside a compact mobile viewport.',
      );
      await run(
        'import math\nprint(sum(i*i for i in range(10)))\nprint(math.sqrt(81))\nprint(input())',
        stdin: 'OpenByte Android\n',
      );
      expect(await read('output'), '285\n9.0\nOpenByte Android\n');
      await run('print(1/0)');
      expect(await read('output'), contains('ZeroDivisionError'));
      expect(await read('result'), contains('code 1'));
      await run(
        'import os\nprint(dict(os.environ))\ntry: open("/etc/passwd").read()\nexcept OSError: print("file denied")\ntry: import js\nexcept ImportError: print("JS denied")\ntry: import socket;socket.socket().connect(("example.com",443))\nexcept OSError: print("network denied")',
      );
      expect(
        await read('output'),
        '{}\nfile denied\nJS denied\nnetwork denied\n',
      );
      await run(
        'try:\n x=bytearray(300*1024*1024)\nexcept MemoryError:\n print("bounded")',
      );
      expect(await read('output'), 'bounded\n');
      await run('import sys\nsys.stdout.write("x"*1000000)');
      expect(await read('result'), contains('Exited with code 0'));
      expect(await read('result'), contains('Showing latest output'));
      final outputFollows = await controller.runJavaScriptReturningResult(
        "(() => { const o=document.getElementById('output'); return o.scrollTop+o.clientHeight>=o.scrollHeight-2; })()",
      );
      expect(outputFollows.toString(), 'true');
      await controller.runJavaScript(
        'document.getElementById("expand-output").click();',
      );
      expect(
        (await controller.runJavaScriptReturningResult(
          'document.getElementById("expand-output").getAttribute("aria-pressed")',
        )).toString(),
        contains('true'),
      );
      await controller.runJavaScript(
        'document.getElementById("expand-output").click();',
      );
      await run(
        '#${'x' * 20000}\nprint(len(input()))',
        stdin: '${'x' * 5000}\n',
      );
      expect(await read('output'), '5000\n');
      final keyboardHints = await controller.runJavaScriptReturningResult(
        "document.getElementById('code').getAttribute('autocapitalize')==='none' && document.getElementById('code').getAttribute('autocorrect')==='off' && !document.getElementById('code').hasAttribute('maxlength')",
      );
      expect(keyboardHints.toString(), 'true');
      await controller.runJavaScript(
        'document.getElementById("code").value="x=0\\nwhile True:\\n print(x)\\n x+=1";document.getElementById("run").click();',
      );
      await Future<void>.delayed(const Duration(milliseconds: 5500));
      expect(await read('status'), 'Running');
      await controller.runJavaScript(
        'document.getElementById("output").scrollTop=0;',
      );
      await Future<void>.delayed(const Duration(milliseconds: 350));
      final liveFollow = await controller.runJavaScriptReturningResult(
        "(() => { const o=document.getElementById('output'); return o.scrollHeight>o.clientHeight && o.scrollTop+o.clientHeight>=o.scrollHeight-2; })()",
      );
      expect(
        liveFollow.toString(),
        'true',
        reason:
            'Each streaming update must follow the newest line automatically.',
      );
      await controller.runJavaScript(
        'document.getElementById("stop").click();',
      );
      await until('status', (text) => text == 'Stopped');
      await run('print(6*7)');
      expect(await read('output'), '42\n');
      await controller.runJavaScript('location.href="file:///etc/passwd";');
      await Future<void>.delayed(const Duration(milliseconds: 200));
      expect(
        await controller.currentUrl(),
        startsWith('https://openbyteacademy-python.vercel.app/'),
      );
    });
  }, timeout: const Timeout(Duration(minutes: 3)));
}
