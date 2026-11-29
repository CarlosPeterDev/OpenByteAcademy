import 'package:material_ui/material_ui.dart';

class PythonSurface extends StatelessWidget {
  final String? themeId;
  const PythonSurface({super.key, this.themeId});
  @override
  Widget build(BuildContext context) => const SizedBox(
    height: 180,
    child: Center(
      child: Text('Open the Python playground on Android or the web.'),
    ),
  );
}
