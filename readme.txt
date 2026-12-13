LizzyE draws to a canvas with the id "canvas"

the following are entries in the global variable "game"

calls: an array of functions that will be called before every render

texts: a table of textures (javascript images, must be loaded)

d2: an array of 2d triangles / models / quads. renders on top of 3d

d3: an array of 3d triangles / models / quads. pixels behind already drawn
	pixels will be discarded, even if the closer pixel is transparent.

matrix2: row major homogeneous matrix to apply to d2 vertexes

matrix3: row major homogeneous matrix to apply to d3 vertexes

genText: creates a texture and puts it into texts after loading
parameters for loading a url:
(
	name,
	url
)
parameters for procedurally generating a trixel texture:
(
	name,
	side length,
	function that takes a trixel coordinate [x, y] and returns a css color
		string
)
parameters for procedurally generating a pixel texture:
(
	name,
	width,
	height,
	function that takes a pixel coordinate [x, y] and returns a css color
		string
)

pixToTrix: maps pixel coordinates to trixel coordinates
input and output: ([u, v], side length) => [u, v]

trixToPix: maps trixel coordinates to pixel coordinates
input and output: ([u, v], side length) => [u, v]

triangles / quads are stored as:
{
	vertex: [row major vertex positions],
	uv: [row major uv coordinates],
	matrix: [optional row major homogeneous matrix applied to vertexes],
	mode: 0/empty=linear 1=pixels 2=trixels 3=linear quad 4=pixel quad,
	texture: name of texture (empty for no texture),
	color: number for color in format 0xRRGGBBAA (empty for no coloring)
}
quads automatically extrapolate the fourth vertex based on the first three
you can append additional triangle vertexes and uvs (not quads)
you can append additional matrices which will draw copies of the vertexes

pixel coordinates are mapped as:
	0, 0 bottom left
	0, 1 top left
	1, 0 bottom right
	1, 1 top right
trixel coordinates are mapped as:
	0, 0 bottom left
	0, 1 top left
	1, 0.5 middle right
trixel coordinates perfectly map to a pixel texture of the same side length and
	are automatically mapped when reading a pixel texture
trixel coordinates repeat in a triangle pattern and the coordinates of left
	pointing triangles are rotated 180 degrees
