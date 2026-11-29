import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'python_surface_stub.dart' as unsupported;

Future<WebViewController> createPythonController({
  void Function(String)? onError,
}) async {
  final value = WebViewController(
    onPermissionRequest: (request) => request.deny(),
  );
  await value.setJavaScriptMode(JavaScriptMode.unrestricted);
  final android = value.platform as AndroidWebViewController;
  await android.setAllowFileAccess(false);
  await android.setAllowContentAccess(false);
  await value.setNavigationDelegate(
    NavigationDelegate(
      onNavigationRequest: (request) {
        if (request.url == 'about:blank') return NavigationDecision.navigate;
        final url = Uri.tryParse(request.url);
        return url?.scheme == 'https' &&
                url?.host == 'openbyteacademy-python.vercel.app' &&
                url?.port == 443
            ? NavigationDecision.navigate
            : NavigationDecision.prevent;
      },
      onWebResourceError: (failure) {
        if (failure.isForMainFrame == true) {
          onError?.call(
            'The playground could not load. Check your connection and try again.',
          );
        }
      },
    ),
  );
  return value;
}

class PythonSurface extends StatefulWidget {
  final String? themeId;
  const PythonSurface({super.key, this.themeId});
  @override
  State<PythonSurface> createState() => _PythonSurfaceState();
}

class _PythonSurfaceState extends State<PythonSurface> {
  WebViewController? controller;
  String? loadedUrl;
  String? error;
  @override
  void initState() {
    super.initState();
    if (defaultTargetPlatform == TargetPlatform.android) initialize();
  }

  Future<void> initialize() async {
    try {
      final value = await createPythonController(
        onError: (message) {
          if (mounted) setState(() => error = message);
        },
      );
      // No JavaScript channel, native bridge, Auth data, cookies, file access or
      // token is supplied to this credential-free execution origin.
      if (mounted) setState(() => controller = value);
    } catch (_) {
      if (mounted) {
        setState(
          () => error =
              'Update Android System WebView, then reopen the playground.',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (defaultTargetPlatform != TargetPlatform.android) {
      return unsupported.PythonSurface(themeId: widget.themeId);
    }
    if (error != null) {
      return Padding(padding: const EdgeInsets.all(20), child: Text(error!));
    }
    final value = controller;
    if (value == null) {
      return const SizedBox(
        height: 180,
        child: Center(child: CircularProgressIndicator()),
      );
    }
    final dark = Theme.of(context).brightness == Brightness.dark;
    final theme = widget.themeId == 'ocean-editor'
        ? 'ocean'
        : widget.themeId == 'midnight-editor'
        ? 'midnight'
        : '';
    final url = Uri.https(
      'openbyteacademy-python.vercel.app',
      '/',
    ).replace(fragment: 'theme=$theme&dark=${dark ? 1 : 0}').toString();
    if (loadedUrl != url) {
      loadedUrl = url;
      value.loadRequest(Uri.parse(url));
    }
    return SizedBox(height: 850, child: WebViewWidget(controller: value));
  }

  @override
  void dispose() {
    unawaited(close());
    super.dispose();
  }

  Future<void> close() async {
    try {
      await controller?.runJavaScript(
        'document.getElementById("reset")?.click(); window.dispatchEvent(new Event("pagehide"));',
      );
      await controller?.loadHtmlString('<!doctype html><title>Closed</title>');
      await controller?.clearLocalStorage();
    } catch (_) {
      /* The platform view may already have been destroyed. */
    }
  }
}
