"""Read the archived water mesh in the same east/north frame as the city pack."""
import json
from struct import iter_unpack, unpack


def water_triangles(path):
    with path.open('rb') as f:
        magic, version, _, size, chunk = unpack('<4sIII4s', f.read(20))
        assert (magic, version, chunk) == (b'glTF', 2, b'JSON')
        doc = json.loads(f.read(size))
        [index] = [i for i, node in enumerate(doc['nodes']) if node.get('name') == '西湖  |  统一水平基准']
        node = doc['nodes'][index]
        # The R47 water is a root node in baked coordinates. Reject a changed
        # coordinate frame instead of silently ignoring a parent transform.
        assert index in doc['scenes'][doc.get('scene', 0)]['nodes']
        assert not {'matrix', 'translation', 'rotation', 'scale'}.intersection(node)
        [part] = doc['meshes'][node['mesh']]['primitives']
        assert part.get('mode', 4) == 4

        def read(key, kind, stride):
            a = doc['accessors'][key]
            view = doc['bufferViews'][a['bufferView']]
            assert a['componentType'] == kind and view.get('byteStride', stride) == stride
            f.seek(28 + size + view.get('byteOffset', 0) + a.get('byteOffset', 0))
            return f.read(stride*a['count'])

        points = [(east, -south) for east, _, south in iter_unpack('<fff', read(part['attributes']['POSITION'], 5126, 12))]
        indices = iter_unpack('<HHH', read(part['indices'], 5123, 2))
        triangles = [(points[a], points[b], points[c]) for a, b, c in indices]
        assert len(triangles) == 20032
        return triangles
