import 'dart:ui_web' as ui_web;
import 'package:web/web.dart' as web;
import 'package:material_ui/material_ui.dart';

class PythonSurface extends StatefulWidget {
  final String? themeId;
  const PythonSurface({super.key, this.themeId});
  @override
  State<PythonSurface> createState() => _PythonSurfaceState();
}

class _PythonSurfaceState extends State<PythonSurface> {
  static int serial = 0;
  late final String viewType;
  late final web.HTMLIFrameElement frame;
  @override
  void initState() {
    super.initState();
    viewType = 'openbyte-python-${serial++}';
    frame = web.HTMLIFrameElement()
      ..title = 'Python playground'
      ..referrerPolicy = 'no-referrer'
      ..setAttribute('sandbox', 'allow-scripts allow-same-origin')
      ..setAttribute(
        'allow',
        "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'",
      )
      ..style.border = '0'
      ..style.width = '100%'
      ..style.height = '100%';
    ui_web.platformViewRegistry.registerViewFactory(viewType, (_) => frame);
  }

  @override
  Widget build(BuildContext context) {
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
    if (frame.src != url) frame.src = url;
    return SizedBox(height: 850, child: HtmlElementView(viewType: viewType));
  }

  @override
  void dispose() {
    frame.src = 'about:blank';
    frame.remove();
    super.dispose();
  }
}
